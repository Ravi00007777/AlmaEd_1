import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parentUpdateDraft, weekLabel } from '../src/lib/parent-update';

test('the week label', () => {
  assert.equal(weekLabel(new Date('2026-10-19T00:00:00Z')), '19–25 Oct');
  assert.equal(weekLabel(new Date('2026-10-26T00:00:00Z')), '26 Oct–1 Nov');
});

test('a parent update says what happened, and only that', () => {
  const t = parentUpdateDraft('Riya', '19–25 Oct', {
    liveClasses: 3,
    teachers: ['Vishwas'],
    gameRounds: 16,
    firstTry: 0.75,
    aiDoubts: 3,
    teacherDoubts: 1,
    check: { pre: 2, post: 5 },
  });
  assert.equal(
    t,
    'Weekly update for Riya (19–25 Oct) 🌟\n• Live classes: 3, with Vishwas\n• AI fraction games: 16 rounds, 75% right first try\n• Doubts asked: 4\n• Fractions check: 2/5 before the class, 5/5 after\nWonderful progress this week!\n— Team AlmaEd',
  );
  const quiet = parentUpdateDraft('Aarav', '19–25 Oct', { liveClasses: 0, teachers: [], gameRounds: 0, firstTry: null, aiDoubts: 0, teacherDoubts: 0 });
  assert.match(quiet, /was not in class/);
  const one = parentUpdateDraft('Aarav', '19–25 Oct', { liveClasses: 1, teachers: ['Asha', 'Vish'], gameRounds: 1, firstTry: 0, aiDoubts: 0, teacherDoubts: 0 });
  assert.match(one, /Live classes: 1, with Asha and Vish\n• AI fraction games: 1 round, 0% right first try\nGood effort/);
});
