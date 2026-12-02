import 'dotenv/config';

const BASE_URL = process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1';
const DEFAULT_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-20b';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function callGroqJson({
  systemPrompt,
  userPrompt,
  model = DEFAULT_MODEL,
  temperature = 0.1,
  maxRetries = 2
}) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error('Missing GROQ_API_KEY in .env');
  }

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const startTime = Date.now();
    const response = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model,
        temperature,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ]
      })
    });

    const latencyMs = Date.now() - startTime;

    if (response.status === 429 && attempt < maxRetries) {
      const retryAfterSec = Number(response.headers.get('retry-after')) || 3;
      console.warn(`Rate limited (429). Retrying in ${retryAfterSec}s...`);
      await sleep(retryAfterSec * 1000);
      continue;
    }

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Groq API Error (${response.status}): ${errorText}`);
    }

    const data = await response.json();
    const rawContent = data.choices?.[0]?.message?.content;

    if (!rawContent) {
      throw new Error('Empty response content received from Groq.');
    }

    let parsed;
    try {
      parsed = JSON.parse(rawContent);
    } catch {
      throw new Error(`Model returned invalid JSON:\n${rawContent}`);
    }

    return {
      result: parsed,
      telemetry: {
        model: data.model || model,
        latencyMs,
        promptTokens: data.usage?.prompt_tokens ?? 0,
        completionTokens: data.usage?.completion_tokens ?? 0,
        totalTokens: data.usage?.total_tokens ?? 0,
        remainingTokensPerMin: response.headers.get('x-ratelimit-remaining-tokens')
      }
    };
  }
}