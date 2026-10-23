import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firstAnswer } from '../src/lib/ai-lesson';

// A model that answers `value` after `ms` (or fails), and stops when cancelled.
const model = (ms: number, value: string | null | Error) => (signal: AbortSignal) =>
  new Promise<string | null>((resolve, reject) => {
    const t = setTimeout(() => (value instanceof Error ? reject(value) : resolve(value)), ms);
    signal.addEventListener('abort', () => (clearTimeout(t), reject(new Error('cancelled'))));
  });
const run = (plan: Record<string, (s: AbortSignal) => Promise<string | null>>, hedge = 30, total = 500) => {
  const started: string[] = [];
  const cancelled: string[] = [];
  const answer = firstAnswer(
    Object.keys(plan).map((m) => ({ model: m, waitMs: 1000 })),
    (m, _w, signal) => {
      started.push(m);
      signal.addEventListener('abort', () => cancelled.push(m));
      return plan[m]!(signal);
    },
    hedge,
    total,
  );
  return { answer, started, cancelled };
};

test('a slow first model: the next starts after the hedge delay, the faster answer wins, the slow one is cancelled', async () => {
  const r = run({ lite: model(200, 'slow'), flash: model(20, 'fast') });
  assert.equal(await r.answer, 'fast');
  assert.deepEqual(r.started, ['lite', 'flash']);
  assert.ok(r.cancelled.includes('lite'));
});

test('a fast first model answers alone (no second free answer spent)', async () => {
  const r = run({ lite: model(5, 'quick'), flash: model(5, 'unused') });
  assert.equal(await r.answer, 'quick');
  assert.deepEqual(r.started, ['lite']);
});

test('a failing model hands over at once; off-topic (null) is an answer; all failing rejects', async () => {
  const a = run({ lite: model(1, new Error('429')), flash: model(5, 'ok') }, 10_000);
  assert.equal(await a.answer, 'ok');
  assert.equal(await run({ lite: model(5, null), flash: model(5, 'x') }).answer, null);
  await assert.rejects(run({ lite: model(1, new Error('429')), flash: model(1, new Error('500')) }).answer, /500/);
  await assert.rejects(run({ lite: model(1000, 'late') }, 30, 50).answer); // the 30 s limit
});
