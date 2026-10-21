import { test } from 'node:test';
import assert from 'node:assert/strict';
import { asSymbols, verifyScene, verifyText } from '../src/lib/ai-classes/verify';
import { CLASSES } from '../src/lib/ai-classes/lesson';
import { sentences } from '../src/lib/ai-classes/scene';

test('right maths passes, in words or symbols', () => {
  for (const s of [
    'Three fourths is bigger than one half.',
    'One half plus one fourth equals three fourths.',
    'Two quarters is the same as one half.',
    'Half of 10 is 5.',
    'So 5/4 is the same as 1 1/4.',
    'Seven eighths take away three eighths leaves four eighths.',
    '2/8 + 3/8 = 5/8',
    'Two times 4 plus 1 is 9.',
    'There are 4 pieces and 3 are shaded.',
  ])
    assert.ok(verifyText(s), `${s} → ${asSymbols(s)}`);
});

test('wrong maths is caught: sums, comparisons, equivalences, fractions of numbers', () => {
  for (const s of [
    'Two fifths is bigger than one half.',
    'One half plus one fourth equals two sixths.',
    'One third is less than one fourth.',
    'Half of 10 is 6.',
    '1/2 + 1/3 = 2/5',
    'Two thirds is the same as four fifths.',
    'Seven fourths is 2 and 3 fourths.',
  ])
    assert.ok(!verifyText(s), `${s} → ${asSymbols(s)}`);
  assert.ok(!verifyScene({ cmd: 'write_step', text: '3/4 = 6/9' }));
  assert.ok(verifyScene({ cmd: 'write_step', text: '3/4 = 6/8' }));
});

test('every lesson sentence, board line, check and hint is right', () => {
  for (const c of CLASSES)
    for (const b of c.lesson.beats) {
      for (const s of sentences(b.speech)) assert.ok(verifyText(s), `${b.id}: ${s}`);
      for (const cmd of b.scene) assert.ok(verifyScene(cmd), `${b.id}: ${JSON.stringify(cmd)}`);
    }
});
