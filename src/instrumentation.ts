import { provider } from './lib/ai-classes/llm';

// Runs once when the server starts: a mistyped LLM_PROVIDER (AI general classes) stops the deploy
// instead of failing on the first doubt.
export function register() {
  provider();
}
