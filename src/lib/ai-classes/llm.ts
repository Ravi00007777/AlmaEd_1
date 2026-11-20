// AI general classes: the LLM behind Almo's doubt answers, picked by LLM_PROVIDER:
// - gemini (default): Gemini Flash-lite on the app's free GEMINI_API_KEY, the owner's choice. Google's
//   free tier may use prompts to improve its products, so the parent consent form says doubts go to
//   Google; only the scrubbed doubt text and the lesson are sent (doubt.ts).
// - anthropic: Claude Haiku (claude-haiku-5-5) with structured output. It rejects sampling parameters
//   (temperature, top_p) and assistant prefill: neither is sent. Never run yet (no key).
// generate() streams the model's JSON text as it is written.

// audio: webm (Opus) recordings Gemini hears before the text (a class's Meet notes); Claude can't.
export type Prompt = { system: string; user: string; audio?: Buffer[] };
export type Generate = (prompt: Prompt, schema: object, signal?: AbortSignal) => AsyncIterable<string>;

const ANTHROPIC_MODEL = 'claude-haiku-5-5';
// The free key gives each model its own small daily allowance (shared with the AI class), so a used-up
// or failing model hands over to the next. AI_CLASS_GEMINI_MODEL replaces the first;
// AI_CLASS_GEMINI_FALLBACK_MODELS (comma-separated) the rest.
const GEMINI_MODELS = [
  process.env.AI_CLASS_GEMINI_MODEL || 'gemini-3.5-flash-lite',
  ...(process.env.AI_CLASS_GEMINI_FALLBACK_MODELS || 'gemini-3.5-flash,gemini-3.6-flash').split(',').map((m) => m.trim()).filter(Boolean),
];
// How long a model gets to start answering before the next one is tried (3 models stay inside the
// route's 30 s).
const START_MS = 7000;

export function provider(env = process.env): 'anthropic' | 'gemini' {
  const p = env.LLM_PROVIDER || 'gemini';
  if (p !== 'anthropic' && p !== 'gemini') throw new Error(`LLM_PROVIDER must be gemini or anthropic, not ${p}`);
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
  if (prompt.audio?.length) throw new Error('Claude cannot hear audio: use LLM_PROVIDER=gemini');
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
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: prompt.system }] },
    contents: [{ role: 'user', parts: [...(prompt.audio ?? []).map((a) => ({ inline_data: { mime_type: 'audio/webm', data: a.toString('base64') } })), { text: prompt.user }] }],
    generationConfig: { responseMimeType: 'application/json', responseJsonSchema: schema, thinkingConfig: { thinkingLevel: 'minimal' } },
  });
  const res = await firstAnswering(GEMINI_MODELS, (model, s) =>
    fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body, signal: s }),
  // A class's audio takes Gemini longer to hear before it starts answering.
  signal, prompt.audio?.length ? 45000 : START_MS);
  for await (const e of events(res)) {
    const parts = (e as { candidates?: { content?: { parts?: { text?: string }[] } }[] }).candidates?.[0]?.content?.parts ?? [];
    for (const p of parts) if (p.text) yield p.text;
  }
};

/**
 * The first model whose response starts within START_MS with a 2xx; the others' failures (a used-up
 * allowance, 5xx, a slow start) are logged and skipped. The time limit only covers the start: once a
 * model is answering, its stream is not cut.
 */
export async function firstAnswering(models: string[], call: (model: string, signal: AbortSignal) => Promise<Response>, signal?: AbortSignal, startMs = START_MS): Promise<Response> {
  let last = 'no model';
  for (const model of models) {
    if (signal?.aborted) break;
    const c = new AbortController();
    const stop = () => c.abort();
    signal?.addEventListener('abort', stop);
    const timer = setTimeout(stop, startMs);
    try {
      const res = await call(model, c.signal);
      if (res.ok) return res;
      last = `${model} HTTP ${res.status}: ${(await res.text()).slice(0, 150)}`;
    } catch (err) {
      last = `${model}: ${signal?.aborted ? 'cancelled' : c.signal.aborted ? `no start in ${startMs} ms` : err instanceof Error ? err.message : err}`;
    } finally {
      clearTimeout(timer);
    }
    console.warn('[ai-class] Gemini model skipped:', last);
  }
  throw new Error(`Gemini: no model answered (${last})`);
}
