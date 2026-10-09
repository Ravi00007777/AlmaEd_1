import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LESSONS } from '../src/components/landing/lessons';

test('every lesson writes on the board and has an aha moment', () => {
  for (const l of LESSONS) {
    assert.ok(l.steps.some((s) => s.board), l.key);
    assert.ok(l.steps.some((s) => s.aha), l.key);
  }
});

test('lesson keys are unique: they name the recorded voice files', () => {
  assert.equal(new Set(LESSONS.map((l) => l.key)).size, LESSONS.length);
});
