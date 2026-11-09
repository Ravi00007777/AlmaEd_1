import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creditChanges, planAt } from '../src/lib/class-credits';

test('class credits: only changes count', () => {
  const before = new Map([
    ['a', true],
    ['b', false],
  ]);
  const changes = creditChanges(before, new Set(['b', 'c']), ['a', 'b', 'c', 'd']);
  assert.deepEqual([...changes], [
    ['a', 1], // was present, now absent: class given back
    ['b', -1],
    ['c', -1], // first marking, present
  ]);
  assert.equal(creditChanges(new Map([['a', true]]), new Set(['a']), ['a']).size, 0); // saving again changes nothing
});

test('class credits: the latest plan running at the class time', () => {
  const d = (s: string) => new Date(s);
  const old = { id: 'old', startsAt: d('2026-01-01'), endsAt: d('2026-07-01'), createdAt: d('2026-01-01') };
  const renewed = { id: 'new', startsAt: d('2026-06-01'), endsAt: d('2026-12-01'), createdAt: d('2026-06-01') };
  assert.equal(planAt([old, renewed], d('2026-06-15'))?.id, 'new');
  assert.equal(planAt([old, renewed], d('2026-03-01'))?.id, 'old');
  assert.equal(planAt([old], d('2026-08-01')), undefined);
});
