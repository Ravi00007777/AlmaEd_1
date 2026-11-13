import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseKey, scoreOmr } from '../src/lib/omr';

test('parseKey: letters, several letters, numbers; rejects anything else', () => {
  assert.deepEqual(parseKey('a, DB\n12.5'), {
    key: [
      { kind: 'one', answer: 'A' },
      { kind: 'many', answer: 'BD' },
      { kind: 'number', answer: '12.5' },
    ],
  });
  assert.ok('error' in parseKey('A E'));
  assert.ok('error' in parseKey('AA'));
  assert.ok('error' in parseKey('  '));
});

test('scoreOmr: +4 right, −1 wrong letters, numbers never negative, blanks 0', () => {
  const { key } = parseKey('A BD 12.5 C') as { key: ReturnType<typeof parseKey> extends { key: infer K } ? K : never };
  const r = scoreOmr(key, ['A', 'DB', '12', ''], 4, 1);
  assert.deepEqual(r, { score: 8, total: 16, right: [true, true, false, null] });
  assert.equal(scoreOmr(key, ['B', 'B', '12.50', 'C'], 4, 1).score, -2 + 4 + 4);
});
