import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firstAnswer, firstLine, firstSentenceApart, toSolution } from '../src/lib/ai-lesson';

// A model that claims the answer after `firstMs` (its first sentence) and answers `value` after `ms`
// (or fails), and stops when cancelled.
const model = (ms: number, value: string | null | Error, firstMs = ms) => (signal: AbortSignal, claim: () => boolean) =>
  new Promise<string | null>((resolve, reject) => {
    const f = setTimeout(() => !claim() && reject(new Error('lost')), firstMs);
    const t = setTimeout(() => (value instanceof Error ? reject(value) : claim() ? resolve(value) : reject(new Error('lost'))), ms);
    signal.addEventListener('abort', () => (clearTimeout(f), clearTimeout(t), reject(new Error('cancelled'))));
  });
const run = (plan: Record<string, (s: AbortSignal, claim: () => boolean) => Promise<string | null>>, hedge = 30, total = 500) => {
  const started: string[] = [];
  const answer = firstAnswer(
    Object.keys(plan).map((m) => ({ model: m, waitMs: 1000 })),
    (m, _w, signal, claim) => {
      started.push(m);
      return plan[m]!(signal, claim);
    },
    hedge,
    total,
  );
  return { answer, started };
};

test('a model slow to start: the next starts after the hedge delay, and the first to write its first sentence wins', async () => {
  const r = run({ lite: model(300, 'slow'), flash: model(60, 'fast', 10) });
  assert.equal(await r.answer, 'fast');
  assert.deepEqual(r.started, ['lite', 'flash']);
});

test('once a model has started its answer, no other model is started or used, even if it is faster to finish', async () => {
  const r = run({ lite: model(120, 'first', 5), flash: model(10, 'unused') });
  assert.equal(await r.answer, 'first');
  assert.deepEqual(r.started, ['lite']);
});

test('a failing model hands over at once (also after its first sentence); off-topic (null) is an answer; all failing rejects', async () => {
  assert.equal(await run({ lite: model(1, new Error('429')), flash: model(5, 'ok') }, 10_000).answer, 'ok');
  assert.equal(await run({ lite: model(20, new Error('wrong sum'), 5), flash: model(5, 'ok') }, 10_000).answer, 'ok');
  assert.equal(await run({ lite: model(5, null), flash: model(5, 'x') }).answer, null);
  await assert.rejects(run({ lite: model(1, new Error('429')), flash: model(1, new Error('500')) }).answer, /500/);
  await assert.rejects(run({ lite: model(1000, 'late') }, 30, 50).answer); // the 30 s limit
});

test('the first line is read from the answer as it is written, exactly as the solution will cut it', () => {
  const full = {
    off_topic: false,
    subject: 'Maths',
    title: 'Pizza left',
    steps: [
      { say: 'The pizza has 8 equal slices, so each slice is 1/8. You ate 2 and your brother ate 3.', board: '8 slices' },
      { say: 'That is 5/8 eaten.', board: '2/8 + 3/8 = 5/8' },
    ],
    answer: '3/8 of the pizza is left.',
  };
  const json = JSON.stringify(full);
  const solution = firstSentenceApart(toSolution(full)!);
  // Not yet: until the sentence's end and the start of the next are written.
  for (const n of [10, json.indexOf('"say"') + 12, json.indexOf('1/8.') + 4]) assert.equal(firstLine(json.slice(0, n)), undefined, `at ${n}`);
  for (const n of [json.indexOf('1/8.') + 6, json.length]) assert.equal(firstLine(json.slice(0, n)), solution.steps[0]!.say);
  // One sentence only: known once its quote closes. Escapes and off-topic.
  const one = JSON.stringify({ off_topic: false, subject: 'Maths', title: 'x', steps: [{ say: 'Half is "1/2"', board: '' }] });
  assert.equal(firstLine(one.slice(0, one.indexOf('1/2') + 3)), undefined);
  assert.equal(firstLine(one), 'Half is "1/2"');
  assert.equal(firstLine('{"off_topic": true, "subject"'), null);
});
