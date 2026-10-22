import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gate } from '../src/lib/ai-classes/access';
import { insights, summaryDraft, weekStart, type AttemptRow } from '../src/lib/ai-classes/insights';
import { BANKS } from '../src/lib/ai-classes/questions';

test('the gate: flag, then cohort seat, then parent consent', () => {
  assert.equal(gate(false, true, true), 'off');
  assert.equal(gate(true, false, true), 'request-seat');
  assert.equal(gate(true, false, false), 'request-seat');
  assert.equal(gate(true, true, false), 'consent');
  assert.equal(gate(true, true, true), 'open');
});

const at = (min: number) => new Date(Date.UTC(2026, 9, 20, 10, min));
const attempt = (a: Partial<AttemptRow>): AttemptRow => ({ studentId: 's1', conceptId: 'equivalent-fractions', hintLevel: 0, solved: false, revealed: false, misconceptions: [], startedAt: at(0), finishedAt: at(1), ...a });

test('insights: practised, hint dependence, slips, minutes, doubts', () => {
  const attempts = [
    attempt({ solved: true }),
    attempt({ solved: true, hintLevel: 2, misconceptions: ['flipped'] }),
    attempt({ revealed: true, hintLevel: 4, misconceptions: ['flipped', 'added-tops'] }),
    attempt({}), // not finished: not counted as practised, but its slips count
    attempt({ studentId: 's2', solved: true }),
  ];
  const sessions = [
    { studentId: 's1', startedAt: at(0), endedAt: at(30) },
    { studentId: 's1', startedAt: at(0), endedAt: new Date(at(0).getTime() + 5 * 3600_000) }, // capped at 90
    { studentId: 's1', startedAt: at(0), endedAt: null }, // never ended: 0
  ];
  const turns = [{ studentId: 's1', flagged: false }, { studentId: 's1', flagged: true }, { studentId: 's2', flagged: true }];
  const i = insights('s1', attempts, sessions, turns);
  assert.equal(i.practised, 3);
  assert.equal(i.solved, 2);
  assert.equal(i.hintDependence, 2 / 3);
  assert.deepEqual(i.misconceptions[0], ['flipped', 2]);
  assert.equal(i.minutes, 120);
  assert.equal(i.doubts, 2);
  assert.equal(i.flagged, 1);
  assert.equal(insights('nobody', attempts, sessions, turns).hintDependence, 0);
});

test('the parent summary: numbers only, never doubt text, says when nothing happened', () => {
  const concepts = BANKS['class5-fractions']!.concepts;
  const week = insights('s1', [attempt({ solved: true }), attempt({ solved: true }), attempt({ revealed: true, hintLevel: 4, misconceptions: ['flipped'] })], [], [{ studentId: 's1', flagged: true }]);
  const text = summaryDraft('Asha', week, { 'parts-of-a-whole': 0.9, 'equivalent-fractions': 0.3 }, concepts);
  assert.match(text, /3 practice questions, getting 2 right/);
  assert.match(text, /Going well: .*/);
  assert.match(text, /Still building: .*/);
  assert.match(text, /flipped/);
  assert.doesNotMatch(text, /doubt/i);
  assert.match(summaryDraft('Asha', insights('s1', [], [], []), {}, concepts), /did not use/);
});

test('weekStart is the Monday of the week (UTC)', () => {
  assert.equal(weekStart(new Date('2026-10-22T15:00:00Z')).toISOString(), '2026-10-19T00:00:00.000Z'); // Thursday
  assert.equal(weekStart(new Date('2026-10-19T00:00:00Z')).toISOString(), '2026-10-19T00:00:00.000Z'); // Monday
  assert.equal(weekStart(new Date('2026-10-25T23:59:00Z')).toISOString(), '2026-10-19T00:00:00.000Z'); // Sunday
});

test('Gemini (free tier) only in development and Vercel previews, never on the live site', async () => {
  const { geminiAllowed } = await import('../src/lib/ai-classes/llm');
  assert.equal(geminiAllowed({ NODE_ENV: 'development' }), true);
  assert.equal(geminiAllowed({ NODE_ENV: 'production', VERCEL_ENV: 'preview' }), true);
  assert.equal(geminiAllowed({ NODE_ENV: 'production', VERCEL_ENV: 'production' }), false);
  assert.equal(geminiAllowed({ NODE_ENV: 'production' }), false);
});
