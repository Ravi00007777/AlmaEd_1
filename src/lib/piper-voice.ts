// The AI class teacher's voice, made on our own server: Piper "kristin" (a free, open neural voice;
// public-domain LibriVox recordings, so fine for a paid service) run by sherpa-onnx, about half a second
// a line, made into a young, cheerful girl's voice (the owner asked for one like Dora the Explorer's)
// rather than a grown man's ("joe", the voice before).
// Piper has no pitch setting, so the line is spoken PITCH times slower and played PITCH times faster
// (its WAV says a higher sample rate): the same speed, about 4.5 semitones higher. It moves the
// voice's resonances up as much, so more sounds squeaky (+50% sounded "like a cat"; +22% like a
// woman). The class's lines are recorded in Gemini's young girl's voice instead (teacher-voices.ts),
// which plays first; this voice speaks live answers and is the backup. A higher noise scale than
// Piper's 0.667 gives a livelier, more sing-song tune. The same voice records the class's
// fixed lines (scripts/piper-voices.ts), so the teacher sounds the same in lessons and live answers.
// The model is in tts/ (English-only espeak data), traced into the function by next.config.js.
import path from 'node:path';
import { speakable } from './speakable';
import { pcmToWav } from './tts';

type Engine = { generate: (o: { text: string; sid: number; speed: number }) => { samples: Float32Array; sampleRate: number } };

const VOICE = 'en_US-kristin-medium';
const DIR = path.join(process.cwd(), 'tts', VOICE);
export const PITCH = 1.3;
const LIVELY = 0.8;
// A touch slower than normal: clearer for a Class 5 student.
export const PIPER_SPEED = 0.95;

let engine: Engine | null = null;
function tts(): Engine {
  if (!engine) {
    const sherpa = require('sherpa-onnx-node');
    engine = new sherpa.OfflineTts({
      model: { vits: { model: path.join(DIR, `${VOICE}.onnx`), tokens: path.join(DIR, 'tokens.txt'), dataDir: path.join(DIR, 'espeak-ng-data'), noiseScale: LIVELY }, numThreads: 2, provider: 'cpu' },
      maxNumSentences: 1,
    }) as Engine;
  }
  return engine;
}

/** One line in the teacher's voice, as 16-bit WAV. */
export function speakPiper(text: string): Buffer {
  const { samples, sampleRate } = tts().generate({ text: speakable(text), sid: 0, speed: PIPER_SPEED / PITCH });
  const pcm = Buffer.alloc(samples.length * 2);
  samples.forEach((s, i) => pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), i * 2));
  return pcmToWav(pcm, Math.round(sampleRate * PITCH));
}
