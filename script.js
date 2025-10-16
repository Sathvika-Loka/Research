(() => {
  // --- Simple Helpers ---
  const $ = (id) => document.getElementById(id);
  const clamp = (val, min, max) => Math.max(min, Math.min(max, val));
  const rand = (min, max) => Math.random() * (max - min) + min;
  const choice = (arr) => arr[Math.floor(Math.random() * arr.length)];

  // --- Elements ---
  const startScreen = $("startScreen");
  const bubbleLayer = $("bubbleLayer");
  const startBtn = $("startBtn");

  const gameScreen = $("gameScreen");
  const gameArea = $("gameArea");
  const catcher = $("catcher");
  const timeValue = $("timeValue");
  const scoreValue = $("scoreValue");
  const targetLetterEl = $("targetLetter");

  const gameOver = $("gameOver");
  const finalScore = $("finalScore");
  const restartBtn = $("restartBtn");

  // --- Start Screen Bubbles ---
  const bubbleColors = ["#22c55e", "#3b82f6", "#eab308", "#ef4444"]; // green, blue, yellow, red
  const bubbles = [];
  let bubbleRAF = null;

  function spawnBubbles(count = 40) {
    clearBubbles();
    const layerRect = bubbleLayer.getBoundingClientRect();
    for (let i = 0; i < count; i++) {
      const bubble = document.createElement("div");
      bubble.className = "bubble";
      const size = rand(10, 38);
      bubble.style.width = `${size}px`;
      bubble.style.height = `${size}px`;
      bubble.style.background = choice(bubbleColors);
      const x = rand(0, layerRect.width - size);
      const y = rand(0, layerRect.height - size);
      const dx = rand(-0.6, 0.6) || 0.2; // avoid too slow
      const dy = rand(-0.6, 0.6) || -0.2;
      bubbleLayer.appendChild(bubble);
      bubbles.push({ el: bubble, x, y, dx, dy, size });
    }
    animateBubbles();
  }

  function animateBubbles() {
    cancelAnimationFrame(bubbleRAF);
    const rect = bubbleLayer.getBoundingClientRect();
    const step = () => {
      for (const b of bubbles) {
        b.x += b.dx; b.y += b.dy;
        // Bounce
        if (b.x <= 0 || b.x >= rect.width - b.size) b.dx *= -1;
        if (b.y <= 0 || b.y >= rect.height - b.size) b.dy *= -1;
        b.el.style.transform = `translate(${b.x}px, ${b.y}px)`;
      }
      bubbleRAF = requestAnimationFrame(step);
    };
    bubbleRAF = requestAnimationFrame(step);
  }

  function clearBubbles() {
    cancelAnimationFrame(bubbleRAF);
    for (const b of bubbles) b.el.remove();
    bubbles.length = 0;
  }

  // --- Game State ---
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const letters = new Set(); // track active letter elements
  let gameRunning = false;
  let lastTimestamp = 0;
  let spawnTimer = 0;
  let spawnEveryMs = 700; // spawn cadence

  let timeLeft = 60; // seconds
  let score = 0;
  let targetLetter = "A";
  let timerIntervalId = null;

  // Catcher motion
  const keys = { left: false, right: false };
  let catcherX = 0; // center x in px
  let catcherSpeed = 520; // px per second

  // --- Game Functions ---
  function setTargetLetter(next = null) {
    targetLetter = next ?? choice(alphabet.split(""));
    targetLetterEl.textContent = targetLetter;
  }

  function resetGame() {
    // Clear letters
    for (const l of letters) l.el.remove();
    letters.clear();

    score = 0; scoreValue.textContent = String(score);
    timeLeft = 60; timeValue.textContent = String(timeLeft);
    setTargetLetter();

    // Position catcher at center
    const rect = gameArea.getBoundingClientRect();
    catcherX = rect.width / 2;
    placeCatcher();

    spawnEveryMs = 700;
    lastTimestamp = performance.now();
  }

  function placeCatcher() {
    const rect = gameArea.getBoundingClientRect();
    const catcherRect = catcher.getBoundingClientRect();
    const half = catcherRect.width / 2;
    catcherX = clamp(catcherX, half, rect.width - half);
    catcher.style.left = `${catcherX}px`;
    catcher.style.transform = `translateX(-50%)`;
  }

  function spawnLetter(forceMatch = false) {
    const rect = gameArea.getBoundingClientRect();
    const char = forceMatch ? targetLetter : choice(alphabet.split(""));
    const el = document.createElement("div");
    el.className = "letter";
    el.textContent = char;
    // Random x across the area
    const x = rand(10, rect.width - 10);
    // Speed scales lightly over time
    const speed = rand(120, 240) + Math.max(0, (60 - timeLeft) * 2);
    el.style.left = `${x}px`;
    el.style.top = `-40px`;
    gameArea.appendChild(el);
    letters.add({ el, x, y: -40, speed, char });
  }

  function updateLetters(dt) {
    const areaRect = gameArea.getBoundingClientRect();
    const catcherRect = catcher.getBoundingClientRect();
    const toRemove = [];

    for (const obj of letters) {
      obj.y += obj.speed * dt;
      obj.el.style.transform = `translateY(${obj.y}px)`;

      // Collision test
      const letterRect = obj.el.getBoundingClientRect();
      const overlapX = !(letterRect.right < catcherRect.left || letterRect.left > catcherRect.right);
      const overlapY = letterRect.bottom >= catcherRect.top && letterRect.top <= catcherRect.bottom;

      if (overlapX && overlapY) {
        const correct = obj.char === targetLetter;
        if (correct) {
          score += 1; scoreValue.textContent = String(score);
          setTargetLetter();
          // Slightly accelerate spawns to increase challenge
          spawnEveryMs = Math.max(350, spawnEveryMs - 12);
          catcher.classList.remove("flash-good");
          void catcher.offsetWidth; // restart animation
          catcher.classList.add("flash-good");
        } else {
          catcher.classList.remove("flash-bad");
          void catcher.offsetWidth;
          catcher.classList.add("flash-bad");
        }
        toRemove.push(obj);
      }

      // Remove if off screen
      if (obj.y > areaRect.height + 60) {
        toRemove.push(obj);
      }
    }

    for (const obj of toRemove) {
      if (letters.has(obj)) {
        letters.delete(obj);
        obj.el.remove();
      }
    }
  }

  function gameLoop(ts) {
    if (!gameRunning) return;
    const dt = Math.min(0.032, (ts - lastTimestamp) / 1000); // cap dt
    lastTimestamp = ts;

    // Move catcher
    const rect = gameArea.getBoundingClientRect();
    const catcherRect = catcher.getBoundingClientRect();
    const half = catcherRect.width / 2;
    if (keys.left) catcherX -= catcherSpeed * dt;
    if (keys.right) catcherX += catcherSpeed * dt;
    catcherX = clamp(catcherX, half, rect.width - half);
    catcher.style.left = `${catcherX}px`;

    // Spawn letters
    spawnTimer += dt * 1000;
    if (spawnTimer >= spawnEveryMs) {
      spawnTimer = 0;
      // Ensure a target letter appears often
      const shouldForce = Math.random() < 0.35; // 35% chance spawn is target
      spawnLetter(shouldForce);
      // Occasionally spawn an extra letter for variety
      if (Math.random() < 0.2) spawnLetter(false);
    }

    // Update letters
    updateLetters(dt);

    requestAnimationFrame(gameLoop);
  }

  function startTimer() {
    clearInterval(timerIntervalId);
    timerIntervalId = setInterval(() => {
      if (!gameRunning) return;
      timeLeft -= 1;
      timeValue.textContent = String(timeLeft);
      if (timeLeft <= 0) {
        endGame();
      }
    }, 1000);
  }

  function startGame() {
    startScreen.classList.add("hidden");
    gameScreen.classList.remove("hidden");

    // Stop bubbles
    clearBubbles();

    resetGame();
    gameRunning = true;
    lastTimestamp = performance.now();
    requestAnimationFrame(gameLoop);
    startTimer();

    // Focus for keyboard input
    gameArea.focus();
  }

  function endGame() {
    gameRunning = false;
    clearInterval(timerIntervalId);
    // Remove remaining letters
    for (const l of letters) l.el.remove();
    letters.clear();

    finalScore.textContent = String(score);
    gameOver.classList.remove("hidden");
  }

  function restartGame() {
    gameOver.classList.add("hidden");
    resetGame();
    gameRunning = true;
    lastTimestamp = performance.now();
    requestAnimationFrame(gameLoop);
    startTimer();
    gameArea.focus();
  }

  // --- Input ---
  function onKeyDown(e) {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") { keys.left = true; }
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") { keys.right = true; }
  }
  function onKeyUp(e) {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") { keys.left = false; }
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") { keys.right = false; }
  }

  // Pointer move to position catcher
  function onPointerMove(e) {
    const rect = gameArea.getBoundingClientRect();
    const x = clamp(e.clientX - rect.left, 0, rect.width);
    catcherX = x;
    placeCatcher();
  }

  // --- Wire up ---
  startBtn.addEventListener("click", startGame);
  restartBtn.addEventListener("click", restartGame);

  window.addEventListener("resize", () => {
    if (!startScreen.classList.contains("hidden")) {
      // Recreate bubbles to fit new size
      spawnBubbles(bubbles.length || 40);
    }
    // Keep catcher constrained
    placeCatcher();
  });

  document.addEventListener("keydown", onKeyDown);
  document.addEventListener("keyup", onKeyUp);
  gameArea.addEventListener("pointermove", onPointerMove);
  gameArea.addEventListener("pointerdown", onPointerMove);

  // Init start screen visuals
  spawnBubbles(56);
})();
