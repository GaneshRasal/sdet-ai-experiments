import "dotenv/config";
import fs from "node:fs";
import path from "node:path";

const specArg = process.argv[2];

if (!specArg) {
  console.error(
    "Usage: node experiments/01-spec-to-gherkin/generate-from-spec.js <path-to-spec-file>",
  );
  process.exitCode = 1;
} else {
  const specPath = path.resolve(specArg);
  const baseName = path.basename(specPath, path.extname(specPath));
  const outDir = path.join(path.dirname(specPath), "..", "feature");
  const outFile = path.join(outDir, `${baseName}.feature`);

  if (fs.existsSync(outFile)) {
    console.log(`Skipped (already exists): ${outFile}`);
  } else {
    const specText = fs.readFileSync(specPath, "utf-8").trim();
    const defaultFeatureName = baseName
      .split(/[-_]+/)
      .filter(Boolean)
      .map((w) => w[0].toUpperCase() + w.slice(1))
      .join(" ");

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
                  open_questions: {
                    type: "array",
                    items: { type: "string" },
                  },
                },
                required: ["feature_name", "scenarios", "open_questions"],
                additionalProperties: false,
              },
            },
          },
          messages: [
            {
              role: "system",
              content:
                'You are a QA engineer in the payments domain. Return valid JSON matching the schema with "feature_name", "scenarios" (4 to 5 distinct scenarios with "@"-prefixed tag, title, and Given/When/Then steps), and top-level "open_questions" (never inside scenarios). Only state status codes or rules explicitly given in the spec; put undefined status codes or ambiguous behavior in open_questions.',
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
      const featureTitle = parsed.feature_name || defaultFeatureName;

      const gherkinLines = [`Feature: ${featureTitle}`, ""];
      for (const sc of parsed.scenarios) {
        const tag = sc.tag.startsWith("@") ? sc.tag : `@${sc.tag}`;
        gherkinLines.push(`  ${tag}`);
        gherkinLines.push(`  Scenario: ${sc.title}`);
        for (const step of sc.steps) {
          gherkinLines.push(`    ${step}`);
        }
        gherkinLines.push("");
      }

      fs.mkdirSync(outDir, { recursive: true });
      fs.writeFileSync(outFile, gherkinLines.join("\n"), "utf-8");

      console.log("Usage:", data.usage);
      console.log("Wrote:", outFile);
      console.log("\n--- OPEN QUESTIONS ---");
      (parsed.open_questions || []).forEach((q, idx) => {
        console.log(`${idx + 1}. ${q}`);
      });
    }
  }
}
