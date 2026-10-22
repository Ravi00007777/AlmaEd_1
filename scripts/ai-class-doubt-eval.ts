// AI general classes: asks the real model the 40 doubts in test/ai-classes/doubts.json and reports how
// long the first spoken sentence takes (p50/p95; the target is under 3 s) and which answers were
// redirected or fell back. Uses LLM_PROVIDER (anthropic needs ANTHROPIC_API_KEY).
//   LLM_PROVIDER=anthropic ANTHROPIC_API_KEY=… npx tsx scripts/ai-class-doubt-eval.ts
import set from '../test/ai-classes/doubts.json';
import { answerDoubt } from '../src/lib/ai-classes/doubt';
import { CLASSES } from '../src/lib/ai-classes/lesson';
import { llm, provider } from '../src/lib/ai-classes/llm';

const lesson = CLASSES[0].lesson;
const pick = (xs: number[], q: number) => xs[Math.min(xs.length - 1, Math.floor(q * xs.length))]!;

async function main() {
  const generate = llm();
  const firsts: number[] = [];
  const wrong: string[] = [];
  // One at a time: the daily cap and rate limits are per student, but the provider's are not.
  for (const d of set.doubts) {
    const t0 = performance.now();
    let first: number | null = null;
    let got = 'answer';
    for await (const e of answerDoubt(lesson, d.beatId, d.question, [], generate)) {
      if ((e.type === 'sentence' || e.type === 'redirect') && first === null) first = performance.now() - t0;
      if (e.type === 'redirect') got = e.reason === 'offTopic' ? 'offtopic' : e.reason;
      if (e.type === 'fallback') got = `fallback:${e.reason}`;
    }
    if (first !== null) firsts.push(first);
    const ok = got === d.expect;
    if (!ok) wrong.push(`${d.question} → ${got} (expected ${d.expect})`);
    console.log(`${ok ? '✓' : '✗'} ${first === null ? '  —  ' : `${(first / 1000).toFixed(2)}s`} ${d.question}`);
  }
  firsts.sort((a, b) => a - b);
  console.log(`\n${provider()}: first sentence p50 ${(pick(firsts, 0.5) / 1000).toFixed(2)} s, p95 ${(pick(firsts, 0.95) / 1000).toFixed(2)} s (${firsts.length}/${set.doubts.length} spoke)`);
  console.log(`${set.doubts.length - wrong.length}/${set.doubts.length} as expected${wrong.length ? `:\n  ${wrong.join('\n  ')}` : ''}`);
}

main();
