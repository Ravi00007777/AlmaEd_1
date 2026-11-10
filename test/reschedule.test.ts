import { test } from 'node:test';
import assert from 'node:assert/strict';
import { istSlot, rescheduleProblem } from '../src/lib/reschedule';

test('istSlot: IST weekday and time', () => {
  assert.deepEqual(istSlot(new Date('2026-11-15T19:00:00Z')), { weekday: 1, time: '00:30' }); // Sun 7pm UTC = Mon 00:30 IST
});

test('rescheduleProblem: notice, range, clashes', () => {
  const now = new Date('2026-11-11T06:00:00Z');
  const at = (s: string) => new Date(s);
  const ok = { now, from: at('2026-11-13T12:00:00Z'), to: at('2026-11-14T12:00:00Z'), clashes: [] };
  assert.equal(rescheduleProblem(ok), null);
  assert.match(rescheduleProblem({ ...ok, from: at('2026-11-11T17:00:00Z') })!, /Too late/); // class in 11h
  assert.match(rescheduleProblem({ ...ok, to: at('2026-11-11T17:00:00Z') })!, /12 hours from now/);
  assert.match(rescheduleProblem({ ...ok, to: at('2027-02-01T12:00:00Z') })!, /60 days/);
  assert.match(rescheduleProblem({ ...ok, to: at('invalid') })!, /Pick a new/);
  assert.match(rescheduleProblem({ ...ok, clashes: [at('2026-11-14T11:30:00Z')] })!, /another class/);
  assert.equal(rescheduleProblem({ ...ok, clashes: [at('2026-11-14T11:00:00Z')] }), null); // ends as the new one starts
});
