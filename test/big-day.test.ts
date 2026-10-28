import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EP1, FOODS, ROOMS, bigDayLines, cutPieces, isFair, shares, type Pt } from '../src/lib/big-day';

const fair = (food: keyof typeof FOODS, cuts: [Pt, Pt][], n: number) => isFair(shares(FOODS[food].poly, cutPieces(FOODS[food].poly, cuts)), n);

test('Fair Share Cutter: a cut is fair only when the pieces are the same size', () => {
  assert.ok(fair('paratha', [[[0, 100], [200, 100]]], 2), 'through the middle');
  assert.ok(fair('paratha', [[[10, 20], [190, 180]]], 2), 'any line through the centre halves a circle');
  assert.ok(!fair('paratha', [[[0, 60], [200, 60]]], 2), 'off the middle');
  assert.ok(!fair('paratha', [[[0, 0], [200, 0]]], 2), 'missing it is one piece');
  assert.ok(fair('sandwich', [[[32, 32], [168, 168]]], 2), 'corner to corner');
  assert.ok(fair('samosa', [[[100, 0], [100, 200]]], 2), 'the samosa from its top corner down');
  assert.ok(!fair('samosa', [[[0, 100], [200, 100]]], 2), 'across the samosa is not fair');
  assert.ok(fair('paratha', [[[0, 100], [200, 100]], [[100, 0], [100, 200]]], 4), 'two crossing cuts: four fourths');
  assert.ok(!fair('paratha', [[[0, 100], [200, 100]], [[40, 0], [160, 200]]], 4), 'two slanted cuts: unequal fourths');
});

test('Big Day: nine rooms, a voice note between each, and no test words in what Almo says', () => {
  assert.equal(ROOMS.length, 9);
  for (const r of ROOMS.slice(0, -1)) assert.ok(r.dadi, r.title);
  assert.equal(EP1.rounds.length, EP1.fair.length);
  assert.equal(EP1.rounds.length, EP1.wobble.length);
  for (const line of bigDayLines()) assert.doesNotMatch(line, /\b(wrong|lesson|chapter|test|marks)\b/i, line);
});
