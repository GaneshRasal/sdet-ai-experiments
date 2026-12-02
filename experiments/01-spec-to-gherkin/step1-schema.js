import "dotenv/config";

const response = await fetch(
  "https://api.groq.com/openai/v1/chat/completions",
  {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
      temperature: 0.1,
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "refund_spec_analysis",
          strict: true,
          schema: {
            type: "object",
            properties: {
              edge_cases: {
                type: "array",
                items: { type: "string" },
              },
              assumptions_and_gaps: {
                type: "array",
                items: { type: "string" },
              },
            },
            required: ["edge_cases", "assumptions_and_gaps"],
            additionalProperties: false,
          },
        },
      },
      messages: [
        {
          role: "system",
          content:
            "You are a payment QA engineer. Extract edge cases and flag missing spec rules.",
        },
        {
          role: "user",
          content: `Endpoint: POST /v1/payments/{id}/refunds
Body: { "amount": integer (minor units), "currency": "INR" | "USD" }
Header: Idempotency-Key (required)
Rule 1: Refund amount must be > 0 and <= remaining refundable balance of a captured payment.
Rule 2: Reusing the same Idempotency-Key with the exact same payload returns 200 OK with the original refund.`,
        },
      ],
    }),
  },
);

const data = await response.json();

if (!response.ok || !data.choices?.[0]) {
  console.error("HTTP Status:", response.status);
  console.error("API Response:", JSON.stringify(data, null, 2));
  process.exitCode = 1;
} else {
  console.log("Usage:", data.usage);
  console.log("Parsed:", JSON.parse(data.choices[0].message.content));
}
