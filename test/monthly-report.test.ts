import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lastMonth, monthRange, reportDraft } from '../src/lib/monthly-report';

test('monthly report: IST month bounds and last month', () => {
  const [start, end] = monthRange('2026-10');
  assert.equal(start.toISOString(), '2026-09-30T18:30:00.000Z');
  assert.equal(end.toISOString(), '2026-10-31T18:30:00.000Z');
  assert.equal(lastMonth(new Date('2026-11-30T19:00:00Z')), '2026-11'); // already 1 Dec in IST
  assert.equal(lastMonth(new Date('2026-11-08T10:00:00Z')), '2026-10');
});

test('monthly report: draft from the facts', () => {
  const base = { classesHeld: 4, marked: 4, attended: 3, topics: ['Fractions'], puzzlesSolved: 12, roomsDone: 2, doubtsAsked: 0, slips: ['Top and bottom swapped'] };
  const text = reportDraft('Riya', '2026-10', base);
  assert.match(text, /attended 3 of 4 classes\./);
  assert.match(text, /solved 12 game rounds, finished 2 rooms of Almo's Big Day\./);
  assert.match(text, /"Top and bottom swapped"/);
  assert.match(text, /Regular attendance/);
  assert.match(reportDraft('Riya', '2026-10', { ...base, attended: 4 }), /full attendance/);
  assert.match(reportDraft('Riya', '2026-10', { ...base, puzzlesSolved: 0, roomsDone: 0 }), /didn't use the AI classes/);
});
