import { geminiAllowed } from './lib/ai-classes/llm';

// Runs once when the server starts. LLM_PROVIDER=gemini is for local development and Vercel previews
// only (Gemini's free tier may use the data): the live site refuses to start with it.
export function register() {
  if (process.env.LLM_PROVIDER === 'gemini' && !geminiAllowed()) {
    throw new Error('LLM_PROVIDER=gemini is not allowed in production (AI general classes): use anthropic');
  }
}
