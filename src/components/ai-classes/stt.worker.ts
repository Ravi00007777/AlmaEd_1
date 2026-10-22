// AI general classes: speech to text on the tablet itself (Whisper tiny, English), so the child's
// voice never leaves the device. WebGPU when the browser has it, else WASM. The model is downloaded
// once (Hugging Face's CDN) and cached by the browser. transformers.js itself is loaded from jsDelivr at
// run time, not bundled: Next 14's minifier can't build onnxruntime-web's module file.
import type { AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers';

// The package's own self-contained browser build (jsDelivr's +esm rebundle splits onnxruntime apart).
const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js';

const MODEL = 'onnx-community/whisper-tiny.en';
let asr: Promise<AutomaticSpeechRecognitionPipeline> | null = null;

// pipeline()'s own types are too big for TypeScript to check here.
type Pipeline = (task: string, model: string, options: object) => Promise<AutomaticSpeechRecognitionPipeline>;
const load = async (device: 'webgpu' | 'wasm') =>
  ((await import(/* webpackIgnore: true */ LIB)) as { pipeline: Pipeline }).pipeline('automatic-speech-recognition', MODEL, {
    device,
    dtype: device === 'webgpu' ? 'fp32' : 'q8',
    progress_callback: (p: { status: string; progress?: number; file?: string }) => {
      if (p.status === 'progress') postMessage({ type: 'progress', file: p.file, progress: p.progress });
    },
  });

self.onmessage = async (e: MessageEvent<{ type: 'load' } | { type: 'transcribe'; id: number; audio: Float32Array }>) => {
  const msg = e.data;
  if (msg.type === 'load') {
    const gpu = 'gpu' in navigator;
    try {
      asr ??= load(gpu ? 'webgpu' : 'wasm');
      await asr;
      postMessage({ type: 'ready', device: gpu ? 'webgpu' : 'wasm' });
    } catch {
      try {
        asr = load('wasm');
        await asr;
        postMessage({ type: 'ready', device: 'wasm' });
      } catch (err) {
        asr = null;
        postMessage({ type: 'error', message: String(err) });
      }
    }
    return;
  }
  try {
    const out = await (await asr!)(msg.audio);
    const text = (Array.isArray(out) ? out[0]?.text : out.text) ?? '';
    postMessage({ type: 'text', id: msg.id, text: text.trim() });
  } catch (err) {
    postMessage({ type: 'text', id: msg.id, text: '', error: String(err) });
  }
};
