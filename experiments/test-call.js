import "dotenv/config";

const start = Date.now();

const response = await fetch(
  "https://api.groq.com/openai/v1/chat/completions",
  {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "openai/gpt-oss-20b",
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            'You are a payment QA engineer. Return valid JSON with a single key "edge_cases" containing an array of strings.',
        },
        {
          role: "user",
          content: `Endpoint: POST /v1/payments/{id}/refunds
               Body: { "amount": integer (minor units), "currency": "INR" | "USD" }
           Header: Idempotency-Key (required)
           Rule 1: Refund amount must be > 0 and <= remaining refundable balance of a captured payment.
         Rule 2: Reusing the same Idempotency-Key with the exact same payload returns 200 OK with the original refund.

         Give 3 edge cases and list assumptions/gaps.`,
        },
      ],
    }),
  },
);
const data = await response.json();
// console.log("data", data);
console.log("Status:", response.status, "| Time (ms):", Date.now() - start);
console.log("Rate limits:", {
  remainingRequests: response.headers.get("x-ratelimit-remaining-requests"),
  remainingTokens: response.headers.get("x-ratelimit-remaining-tokens"),
});
console.log("Token usage:", data.usage);
console.log("Content:\n", data.choices?.[0]?.message?.content);
// console.log("Prompt sent:", JSON.stringify(messages, null, 2));
