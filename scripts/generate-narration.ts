// AI general classes: pre-renders every beat, check question, hint and fixed line of each class in
// Almo's voice with Kokoro (kokoro-js, runs here in Node, free), one sentence at a time, so the
// lesson knows when each sentence starts (narration.json) and fires its scene cues then. The class
// only ever plays these static files. Lines whose words haven't changed are skipped:
//   npx tsx scripts/generate-narration.ts
// WAV -> AAC .m4a with macOS's afconvert, or ffmpeg elsewhere (the GitHub Actions job,
// .github/workflows/narration.yml). The first run downloads the model (~90 MB).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { KokoroTTS } from 'kokoro-js';
import { CLASSES, clipTexts } from '../src/lib/ai-classes/lesson';
import { sentences, type Narration } from '../src/lib/ai-classes/scene';

const VOICE = 'af_heart';
const SPEED = 0.9; // a little slower: clearer for a Class 5 child
const GAP = 0.3; // seconds of quiet between sentences
const tmp = mkdtempSync(join(tmpdir(), 'almo-narration-'));

// Kokoro reads "3/4" as a date or "three slash four"; the lesson says fractions in words anyway.
const speakable = (s: string) => s.replace(/(\d+)\/(\d+)/g, '$1 over $2');

function wav(samples: Float32Array, rate: number) {
  const pcm = Buffer.alloc(samples.length * 2);
  samples.forEach((s, i) => pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), i * 2));
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

async function main() {
  const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' });
  for (const c of CLASSES) {
    const file = `content/${c.id}/narration.json`;
    const narration: Narration = { voice: VOICE, clips: { ...c.narration.clips } };
    const wanted = clipTexts(c.lesson);
    // Clips of lines no longer in the lesson are dropped from the list (their files stay).
    for (const id of Object.keys(narration.clips)) if (!(id in wanted)) delete narration.clips[id];
    let made = 0;
    for (const [id, text] of Object.entries(wanted)) {
      const src = `/ai-classes/audio/${c.id}/${id}.m4a`;
      if (narration.clips[id]?.text === text && narration.voice === c.narration.voice && existsSync(`public${src}`)) continue;
      const parts: Float32Array[] = [];
      const times: { start: number; end: number }[] = [];
      let rate = 24000;
      let at = 0;
      for (const sentence of sentences(text)) {
        const audio = await tts.generate(speakable(sentence), { voice: VOICE, speed: SPEED });
        rate = audio.sampling_rate;
        const samples = audio.audio as Float32Array;
        times.push({ start: +at.toFixed(2), end: +(at + samples.length / rate).toFixed(2) });
        parts.push(samples, new Float32Array(Math.round(GAP * rate)));
        at += samples.length / rate + GAP;
      }
      const all = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
      parts.reduce((o, p) => (all.set(p, o), o + p.length), 0);
      const w = join(tmp, `${id}.wav`);
      writeFileSync(w, wav(all, rate));
      execFileSync('mkdir', ['-p', `public/ai-classes/audio/${c.id}`]);
      if (process.platform === 'darwin') execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '64000', w, `public${src}`]);
      else execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', w, '-c:a', 'aac', '-b:a', '64k', `public${src}`]);
      narration.clips[id] = { src, text, sentences: times };
      writeFileSync(file, `${JSON.stringify(narration, null, 2)}\n`);
      made++;
      console.log(`${c.id} ${id}  ${text.slice(0, 70)}`);
    }
    writeFileSync(file, `${JSON.stringify(narration, null, 2)}\n`);
    console.log(`${c.id}: ${made} rendered, ${Object.keys(wanted).length - made} already there`);
  }
}

main();
