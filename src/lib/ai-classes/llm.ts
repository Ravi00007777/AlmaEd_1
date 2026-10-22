// AI general classes: the LLM behind Almo's doubt answers, picked by LLM_PROVIDER:
// - anthropic (default, production): Claude Haiku (claude-haiku-5-5) with structured output. It
//   rejects sampling parameters (temperature, top_p) and assistant prefill: neither is sent.
// - gemini: local development with synthetic test questions only (free-tier data may be used by
//   Google). Refused in production (see also src/instrumentation.ts).
// generate() streams the model's JSON text as it is written.

export type Prompt = { system: string; user: string };
export type Generate = (prompt: Prompt, schema: object, signal?: AbortSignal) => AsyncIterable<string>;

const ANTHROPIC_MODEL = 'claude-haiku-5-5';
const GEMINI_MODEL = process.env.GEMINI_DEV_MODEL || 'gemini-3.5-flash-lite';

// Gemini's free tier may use prompts to improve Google's products: fine for development and for
// testing a Vercel preview with test accounts, never on the live site with real children.
export const geminiAllowed = (env = process.env) => env.NODE_ENV !== 'production' || env.VERCEL_ENV === 'preview';

export function provider(): 'anthropic' | 'gemini' {
  const p = process.env.LLM_PROVIDER || 'anthropic';
  if (p !== 'anthropic' && p !== 'gemini') throw new Error(`LLM_PROVIDER must be anthropic or gemini, not ${p}`);
  if (p === 'gemini' && !geminiAllowed()) throw new Error('LLM_PROVIDER=gemini is for local development and Vercel previews only');
  return p;
}

export function llm(): Generate {
  return provider() === 'gemini' ? gemini : anthropic;
}

// Server-sent events: each `data:` line's JSON.
async function* events(res: Response): AsyncIterable<Record<string, unknown>> {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (line.startsWith('data:')) {
        try {
          yield JSON.parse(line.slice(5));
        } catch {
          // a keep-alive or partial line: skip
        }
      }
    }
  }
}

const anthropic: Generate = async function* (prompt, schema, signal) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error('ANTHROPIC_API_KEY is not set');
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: ANTHROPIC_MODEL,
      max_tokens: 700,
      stream: true,
      system: prompt.system,
      messages: [{ role: 'user', content: prompt.user }],
      output_config: { format: { type: 'json_schema', schema } },
    }),
    signal,
  });
  if (!res.ok) throw new Error(`Anthropic HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  for await (const e of events(res)) {
    if (e.type === 'error') throw new Error(`Anthropic stream error: ${JSON.stringify(e.error).slice(0, 200)}`);
    const delta = e.delta as { type?: string; text?: string } | undefined;
    if (e.type === 'content_block_delta' && delta?.type === 'text_delta' && delta.text) yield delta.text;
  }
};

const gemini: Generate = async function* (prompt, schema, signal) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set');
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:streamGenerateContent?alt=sse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: prompt.system }] },
      contents: [{ role: 'user', parts: [{ text: prompt.user }] }],
      generationConfig: { responseMimeType: 'application/json', responseJsonSchema: schema, thinkingConfig: { thinkingLevel: 'minimal' } },
    }),
    signal,
  });
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  for await (const e of events(res)) {
    const parts = (e as { candidates?: { content?: { parts?: { text?: string }[] } }[] }).candidates?.[0]?.content?.parts ?? [];
    for (const p of parts) if (p.text) yield p.text;
  }
};
