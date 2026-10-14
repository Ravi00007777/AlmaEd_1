import { test } from 'node:test';
import assert from 'node:assert/strict';
import { speakable } from '../src/lib/speakable';

test('maths is spoken as words', () => {
  assert.equal(speakable('Let’s solve x² − 5x + 6 = 0 together.'), 'Let’s solve x squared minus 5x plus 6 equals 0 together.');
  assert.equal(speakable('F = 2 kg × 3 m/s²'), 'F equals 2 kg times 3 m/s squared');
  assert.equal(speakable('6CO₂ + 6H₂O → C₆H₁₂O₆'), '6CO₂ plus 6H₂O, which gives C₆H₁₂O₆');
  assert.equal(speakable('That’s 6.022 × 10²³ molecules.'), 'That’s 6.022 times 10 to the power 23 molecules.');
  assert.equal(speakable('Spot on!'), 'Spot on!');
  assert.equal(speakable('1/3 + 1/6 = 1/2, due 12/10/2026'), '1 over 3 plus 1 over 6 equals 1 over 2, due 12/10/2026');
});
