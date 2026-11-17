import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSubjects } from '../src/lib/teacher-subjects';

test('parseSubjects: trimmed, capitalised, no repeats, at most 10', () => {
  assert.deepEqual(parseSubjects(' maths, Physics ,MATHS,\n jee  advanced ,'), ['Maths', 'Physics', 'Jee advanced']);
  assert.deepEqual(parseSubjects(''), []);
  assert.equal(parseSubjects(Array.from({ length: 15 }, (_, i) => `s${i}`).join(',')).length, 10);
});
