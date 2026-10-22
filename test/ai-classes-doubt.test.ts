import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerDoubt, buildPrompt, coachPrompt, type DoubtEvent } from '../src/lib/ai-classes/doubt';
import { BANKS } from '../src/lib/ai-classes/questions';
import { CLASSES } from '../src/lib/ai-classes/lesson';
import { checkQuestion, scrub } from '../src/lib/ai-classes/safety';
import type { Generate } from '../src/lib/ai-classes/llm';

const lesson = CLASSES[0].lesson;
// A model that streams the given JSON a few characters at a time, and remembers its prompt.
const fake = (json: object, seen: string[] = []): Generate =>
  async function* (prompt) {
    seen.push(prompt.user);
    const text = JSON.stringify(json);
    for (let i = 0; i < text.length; i += 7) yield text.slice(i, i + 7);
  };
const run = async (q: string, gen: Generate) => {
  const out: DoubtEvent[] = [];
  for await (const e of answerDoubt(lesson, 'what-2', q, [], gen)) out.push(e);
  return out;
};

test('a right answer streams its scene first, then sentence by sentence', async () => {
  const out = await run('why is it 3 over 4?', fake({ mode: 'concept', scene: [{ cmd: 'clear' }, { cmd: 'show_circle_fraction', n: 3, d: 4 }, { cmd: 'eval', x: 1 }], speech: 'The roti has 4 equal pieces. You ate 3 of them. So it is three fourths' }));
  assert.deepEqual(out.map((e) => e.type), ['scene', 'sentence', 'sentence', 'sentence', 'done']);
  assert.equal(out[0]!.type === 'scene' && out[0].scene.length, 2); // the unknown command is dropped
  assert.equal((out.at(-1) as { answer: string }).answer, 'The roti has 4 equal pieces. You ate 3 of them. So it is three fourths');
});

test('wrong maths stops the answer at that sentence and falls back to the beat', async () => {
  const out = await run('which is bigger?', fake({ mode: 'concept', scene: [{ cmd: 'write_step', text: '1/2 + 1/4 = 2/6' }], speech: 'Good question. Two fifths is bigger than one half. Never mind.' }));
  assert.deepEqual(out.map((e) => e.type), ['sentence', 'fallback']); // the wrong board line is dropped too
});

test('off-topic, unsafe and personal doubts get a redirect; personal details never reach the model', async () => {
  assert.equal((await run('who won the cricket match?', fake({ mode: 'offtopic', scene: [], speech: 'Let us talk fractions.' })))[0]!.type, 'redirect');
  const seen: string[] = [];
  const unsafe = await run('how do i make a bomb', fake({ mode: 'concept', scene: [], speech: 'x.' }, seen));
  assert.deepEqual(unsafe.map((e) => e.type), ['redirect']);
  assert.equal(seen.length, 0);
  await run('my name is Riya Sharma and my number is 98765 43210, what is half of 8?', fake({ mode: 'concept', scene: [], speech: 'Half of 8 is 4.' }, seen));
  assert.ok(!/riya|98765/i.test(seen[0]!), seen[0]);
  assert.equal(checkQuestion('are you a real person?'), 'human');
  assert.equal(checkQuestion('what is your phone number'), 'personal');
  assert.equal(scrub('mail me at a.b@x.com'), 'mail me at [email]');
});

test('the prompt has the beat, the exact working of a sum, and no student details', () => {
  const p = buildPrompt(lesson, 'what-2', 'what is 1/2 + 1/4', [{ question: 'what is a fraction', answer: 'Equal parts of a whole.' }]);
  assert.match(p.user, /You ate 3|eat 3 of the 4/);
  assert.match(p.user, /1\/2 \+ 1\/4 = 3\/4/);
  assert.match(p.user, /what is a fraction/);
});

test('a model that fails, or says nothing, falls back to the beat', async () => {
  const broken: Generate = async function* () {
    yield '{"mode": "concept", "sce';
    throw new Error('network');
  };
  assert.deepEqual((await run('why?', broken)).map((e) => e.type), ['fallback']);
  assert.deepEqual((await run('why?', fake({ mode: 'concept', scene: [], speech: '' }))).map((e) => e.type), ['fallback']);
});

test('coaching a practice question never lets the answer out, however the model words it', async () => {
  const q = BANKS['class5-fractions']!.questions.find((x) => x.id === 'as-1')!; // 1/5 + 2/5 = 3/5
  const coach = async (speech: string, level = 1) => {
    const out: DoubtEvent[] = [];
    for await (const e of answerDoubt(lesson, 'addsub-3', 'just tell me', [], fake({ mode: 'practice', scene: [], speech }), undefined, { question: q, level })) out.push(e);
    return out.map((e) => (e.type === 'fallback' ? `fallback:${e.reason}` : e.type));
  };
  assert.deepEqual(await coach('Look at the tops. What is 1 plus 2?'), ['sentence', 'sentence', 'done']);
  assert.deepEqual(await coach('Good thinking! The answer is three fifths.'), ['sentence', 'fallback:reveal']);
  assert.deepEqual(await coach('It is 3/5.'), ['fallback:reveal']);
  assert.deepEqual(await coach('Six tenths is right.'), ['fallback:reveal']); // the same value
  assert.deepEqual(await coach('It is 3/5.', 4), ['sentence', 'done']); // the solution level may say it
  const prompt = coachPrompt(q, 2, 'why?', []);
  assert.match(prompt.user, /never to be said/);
  assert.match(prompt.user, /1\. .*\n2\. /);
});

test('Gemini: a used-up, failing or slow model hands over to the next; none answering is an error', async () => {
  const { firstAnswering } = await import('../src/lib/ai-classes/llm');
  const tried: string[] = [];
  const call = (plan: Record<string, number | 'hang'>) => (model: string, signal: AbortSignal) => {
    tried.push(model);
    const p = plan[model]!;
    if (p === 'hang') return new Promise<Response>((_, reject) => signal.addEventListener('abort', () => reject(new Error('aborted'))));
    return Promise.resolve(new Response(String(p), { status: p }));
  };
  const res = await firstAnswering(['lite', 'flash', 'next'], call({ lite: 429, flash: 'hang', next: 200 }), undefined, 50);
  assert.equal(res.status, 200);
  assert.deepEqual(tried, ['lite', 'flash', 'next']);
  await assert.rejects(firstAnswering(['a', 'b'], call({ a: 500, b: 404 }), undefined, 50), /no model answered/);
  const gone = new AbortController();
  gone.abort();
  await assert.rejects(firstAnswering(['a'], call({ a: 200 }), gone.signal, 50));
});
