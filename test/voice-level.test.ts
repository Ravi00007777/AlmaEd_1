import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loudness } from '../src/components/landing/device-voice';

test('loudness: shut in silence, about 1 while speaking, FPS frames a second', () => {
  const rate = 8000;
  const samples = new Float32Array(rate); // 1 s: silent half, then a loud tone
  for (let i = rate / 2; i < rate; i++) samples[i] = 0.5 * Math.sin(i / 3);
  const env = loudness(samples, rate);
  assert.equal(env.length, 40);
  assert.ok(env[5]! < 0.01, 'silent at the start');
  assert.ok(env[30]! > 0.9, 'open while loud');
  assert.ok(env.every((v) => v >= 0 && v <= 1));
});
