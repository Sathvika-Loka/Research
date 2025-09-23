const zapierWebhookURL = "https://hooks.zapier.com/hooks/catch/24714916/u1tceeo/"; // your Zapier webhook

document.getElementById("paperForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const paperName = document.getElementById("paperName").value;

  const response = await fetch(zapierWebhookURL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ paperName }),
  });

  const result = await response.json();
  document.getElementById("summaryResult").innerText = result.summary || "No result found.";
});
