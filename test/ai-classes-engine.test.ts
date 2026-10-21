import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initial, MAX_TRIES, step, type Event, type State } from '../src/lib/ai-classes/engine';

const BEATS = [{}, { check: {} }, {}];
const run = (events: Event[], from: State = initial()) => events.reduce((s, e) => step(s, e, BEATS), from);

test('the lesson plays beat by beat, stops at a check, and finishes', () => {
  let s = run([{ type: 'START' }]);
  assert.deepEqual([s.mode, s.beat], ['TEACHING', 0]);
  s = run([{ type: 'BEAT_END' }], s);
  assert.deepEqual([s.mode, s.beat], ['TEACHING', 1]);
  s = run([{ type: 'BEAT_END' }], s);
  assert.equal(s.mode, 'CHECKING');
  s = run([{ type: 'CHECKED', correct: true }], s);
  assert.deepEqual([s.mode, s.beat], ['TEACHING', 2]);
  s = run([{ type: 'BEAT_END' }], s);
  assert.equal(s.mode, 'FINISHED');
});

test('a wrong answer gets another try, then the lesson moves on', () => {
  let s = run([{ type: 'START', beat: 1 }, { type: 'BEAT_END' }, { type: 'CHECKED', correct: false }]);
  assert.deepEqual([s.mode, s.tries], ['CHECKING', 1]);
  for (let i = 1; i < MAX_TRIES; i++) s = run([{ type: 'CHECKED', correct: false }], s);
  assert.deepEqual([s.mode, s.beat, s.tries], ['TEACHING', 2, 0]);
});

test('raising a hand mid-beat saves the place, answers, and replays that beat from its start', () => {
  let s = run([{ type: 'START' }, { type: 'BEAT_END' }, { type: 'SENTENCE', index: 2 }, { type: 'RAISE_HAND' }]);
  assert.equal(s.mode, 'LISTENING');
  assert.deepEqual(s.saved, { beat: 1, sentence: 2, mode: 'TEACHING' });
  // Teaching events are ignored while the doubt is on.
  s = run([{ type: 'BEAT_END' }, { type: 'SENTENCE', index: 0 }], s);
  assert.equal(s.mode, 'LISTENING');
  s = run([{ type: 'ASK', question: '  why equal parts? ' }], s);
  assert.deepEqual([s.mode, s.question], ['ANSWERING', 'why equal parts?']);
  s = run([{ type: 'ANSWERED' }], s);
  assert.equal(s.mode, 'RESUMING');
  s = run([{ type: 'RESUMED' }], s);
  assert.deepEqual([s.mode, s.beat, s.sentence, s.saved], ['TEACHING', 1, 0, null]);
});

test('a hand raised during a check goes back to the same check', () => {
  let s = run([{ type: 'START', beat: 1 }, { type: 'BEAT_END' }, { type: 'CHECKED', correct: false }, { type: 'RAISE_HAND' }]);
  s = run([{ type: 'CANCEL' }, { type: 'RESUMED' }], s);
  assert.deepEqual([s.mode, s.beat, s.tries], ['CHECKING', 1, 1]);
});

test('an empty question, or a hand raised when nothing is playing, changes nothing', () => {
  assert.equal(run([{ type: 'RAISE_HAND' }]).mode, 'IDLE');
  const listening = run([{ type: 'START' }, { type: 'RAISE_HAND' }]);
  assert.equal(run([{ type: 'ASK', question: '   ' }], listening).mode, 'LISTENING');
  assert.equal(run([{ type: 'RAISE_HAND' }], listening).saved?.beat, 0);
});
