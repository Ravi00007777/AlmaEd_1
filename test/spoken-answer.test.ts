import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchSpoken, spokenNumbers } from '../src/lib/spoken-answer';

test('numbers said as words or digits', () => {
  assert.deepEqual(spokenNumbers('three fourths'), [3, 4]);
  assert.deepEqual(spokenNumbers('five fourteenths'), [5, 14]);
  assert.deepEqual(spokenNumbers('one half'), [1, 2]);
  assert.deepEqual(spokenNumbers('3/4'), [3, 4]);
  assert.deepEqual(spokenNumbers('the answer is eight'), [8]);
});

test('a spoken answer picks its option', () => {
  const opts = ['3/8', '8/3', '3/5'];
  assert.equal(matchSpoken(['three eighths'], opts), 0);
  assert.equal(matchSpoken(['8 by 3'], opts), 1);
  assert.equal(matchSpoken(['3 over 5'], opts), 2);
  // "eight" alone fits 8, not 3/8; "three eighths" fits 3/8 better than 8.
  assert.equal(matchSpoken(['eight'], ['2', '4', '8', '3/8']), 2);
  assert.equal(matchSpoken(['three eighths'], ['8', '3/8']), 1);
  // Unclear or nothing heard: no pick. A later guess is tried when the first fits nothing.
  assert.equal(matchSpoken(['hello'], opts), null);
  assert.equal(matchSpoken([], opts), null);
  assert.equal(matchSpoken(['banana', 'five sevenths'], ['5/7', '6/7']), 0);
  assert.equal(matchSpoken(['yes'], ['Yes', 'No']), 0);
  assert.equal(matchSpoken(['three and four'], ['2 and 6', '3 and 4', '1 and 12']), 1);
  assert.equal(matchSpoken(['ten newtons'], ['7 N', '10 N', '3 N']), 1);
  assert.equal(matchSpoken(['eighteen'], ['1', '2', '18']), 2);
  assert.equal(matchSpoken(['oxygen'], ['Carbon dioxide', 'Oxygen', 'Nitrogen']), 1);
});
