import { llm } from '@/lib/ai-classes/llm';

// One structured answer from the app's LLM (Gemini's free tier by default, see ai-classes/llm.ts),
// or null when it fails. Callers send no names or contact details: only lesson text and numbers.
export async function askJson<T>(system: string, user: string, schema: object): Promise<T | null> {
  try {
    let text = '';
    for await (const chunk of llm()({ system, user }, schema, AbortSignal.timeout(25000))) text += chunk;
    return JSON.parse(text) as T;
  } catch (e) {
    console.error('[ai] no answer', e);
    return null;
  }
}
