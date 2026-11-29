import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickStats } from '../src/lib/home-stats';

test('numbers too small to impress are left out', () => {
  assert.deepEqual(pickStats({ students: 9, classes: 49, ratings: 9, avgStars: 5 }), []);
});

test('real numbers show, and the rating rounds down', () => {
  const stats = pickStats({ students: 40, classes: 600, ratings: 120, avgStars: 4.78 });
  assert.deepEqual(stats.map((s) => s.value), [40, 600, 4.7]);
});

test('a low or missing rating is left out', () => {
  assert.equal(pickStats({ students: 0, classes: 0, ratings: 50, avgStars: 3.9 }).length, 0);
  assert.equal(pickStats({ students: 0, classes: 0, ratings: 50, avgStars: null }).length, 0);
});
