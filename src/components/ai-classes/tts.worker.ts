// AI general classes: Almo's voice for live doubt answers, made on the tablet with Kokoro (the same
// voice as the pre-rendered narration). WebGPU when available, else WASM; loaded in the background
// once the class starts. kokoro-js is loaded from jsDelivr at run time, not bundled (see stt.worker.ts).
import type { KokoroTTS } from 'kokoro-js';

// The package's own self-contained browser build (jsDelivr's +esm rebundle pulls in an older transformers).
const LIB = 'https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js';

const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';
let tts: Promise<KokoroTTS> | null = null;

self.onmessage = async (e: MessageEvent<{ type: 'load' } | { type: 'speak'; id: number; text: string }>) => {
  const msg = e.data;
  if (msg.type === 'load') {
    const gpu = 'gpu' in navigator;
    try {
      tts ??= import(/* webpackIgnore: true */ LIB).then((m: { KokoroTTS: typeof KokoroTTS }) => m.KokoroTTS.from_pretrained(MODEL, { dtype: gpu ? 'fp32' : 'q8', device: gpu ? 'webgpu' : 'wasm' }));
      await tts;
      postMessage({ type: 'ready', device: gpu ? 'webgpu' : 'wasm' });
    } catch (err) {
      tts = null;
      postMessage({ type: 'error', message: String(err) });
    }
    return;
  }
  try {
    const audio = await (await tts!).generate(msg.text, { voice: 'af_heart', speed: 0.9 });
    const samples = audio.audio as Float32Array;
    postMessage({ type: 'audio', id: msg.id, samples, rate: audio.sampling_rate }, { transfer: [samples.buffer] });
  } catch {
    postMessage({ type: 'audio', id: msg.id, samples: null, rate: 0 });
  }
};
