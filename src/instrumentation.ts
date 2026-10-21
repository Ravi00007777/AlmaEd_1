// Runs once when the server starts. LLM_PROVIDER=gemini is for local development only (Gemini's free
// tier may use the data): the server refuses to start with it in production.
export function register() {
  if (process.env.LLM_PROVIDER === 'gemini' && process.env.NODE_ENV === 'production') {
    throw new Error('LLM_PROVIDER=gemini is not allowed in production (AI general classes): use anthropic');
  }
}
