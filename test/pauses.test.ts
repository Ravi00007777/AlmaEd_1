import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pcmToWav } from '../src/lib/tts';
import { pauses } from '../src/lib/pauses';

const RATE = 24000;
// Speech is a tone; silence is zeros. Parts in seconds.
function clip(parts: [kind: 'tone' | 'quiet', sec: number][]) {
  const samples: number[] = [];
  for (const [kind, sec] of parts) for (let i = 0; i < sec * RATE; i++) samples.push(kind === 'tone' ? Math.round(Math.sin(i / 8) * 8000) : 0);
  const pcm = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) => pcm.writeInt16LE(v, i * 2));
  return pcmToWav(pcm, RATE);
}

test('pauses: finds a long silence inside a line, and the silence after it', () => {
  const p = pauses(clip([['tone', 1], ['quiet', 2.5], ['tone', 1], ['quiet', 0.5]]));
  assert.ok(Math.abs(p.inside - 2.5) < 0.1, `inside ${p.inside}`);
  assert.ok(Math.abs(p.after - 0.5) < 0.1, `after ${p.after}`);
  const ok = pauses(clip([['tone', 1], ['quiet', 0.3], ['tone', 1]]));
  assert.ok(ok.inside < 0.4, `a breath is fine: ${ok.inside}`);
  assert.equal(pauses(clip([['quiet', 1]])).inside, Infinity);
});
