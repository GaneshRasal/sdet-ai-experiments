import "dotenv/config";
import fs from "node:fs";
import path from "node:path";

const specText = `Endpoint: POST /v1/payments/{id}/refunds
Body: { "amount": integer (minor units), "currency": "INR" | "USD" }
Header: Idempotency-Key (required)
Rule 1: Refund amount must be > 0 and <= remaining refundable balance of a captured payment.
Rule 2: Reusing the same Idempotency-Key with the exact same payload returns 200 OK with the original refund.`;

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
      reasoning_effort: "low",
      reasoning_format: "hidden",
      max_completion_tokens: 1500,
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "gherkin_spec_output",
          strict: true,
          schema: {
            type: "object",
            properties: {
              feature_name: { type: "string" },
              scenarios: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    tag: { type: "string" },
                    title: { type: "string" },
                    steps: {
                      type: "array",
                      items: { type: "string" },
                    },
                  },
                  required: ["tag", "title", "steps"],
                  additionalProperties: false,
                },
              },
              assumptions_and_gaps: {
                type: "array",
                items: { type: "string" },
              },
            },
            required: ["feature_name", "scenarios", "assumptions_and_gaps"],
            additionalProperties: false,
          },
        },
      },
      messages: [
        {
          role: "system",
          content:
            'You are a QA engineer in the payments domain. Return valid JSON matching the schema. The root object contains three keys: "feature_name" (string), "scenarios" (array of 4 to 5 objects, each with only "tag" starting with "@", "title", and "steps"), and "open_questions" (top-level array of strings listing missing spec rules or undefined status codes). Do not put "open_questions" inside scenario objects.',
        },
        {
          role: "user",
          content: specText,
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
  const parsed = JSON.parse(data.choices[0].message.content);

  const gherkinLines = [`Feature: ${parsed.feature_name}`, ""];
  for (const sc of parsed.scenarios) {
    const normalizedTag = sc.tag.startsWith("@") ? sc.tag : `@${sc.tag}`;
    gherkinLines.push(`  ${normalizedTag}`);
    gherkinLines.push(`  Scenario: ${sc.title}`);
    for (const step of sc.steps) {
      gherkinLines.push(`    ${step}`);
    }
    gherkinLines.push("");
  }

  const gherkinText = gherkinLines.join("\n");
  const outDir = path.join("experiments", "01-spec-to-gherkin", "feature");
  const featurePath = path.join(outDir, "payment-refunds.feature");

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(featurePath, gherkinText, "utf-8");

  console.log("Usage:", data.usage);
  console.log("Saved feature file to:", featurePath);
  console.log("\n--- GENERATED GHERKIN ---\n" + gherkinText);
  console.log("\n--- OPEN QUESTIONS ---");
  (parsed.open_questions || []).forEach((q, idx) => {
    console.log(`${idx + 1}. ${q}`);
  });
}
