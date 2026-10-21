'use client';
// AI general classes: the speech workers from the page's side. Listening: push-to-talk recording
// (the mic is on only between the two taps), turned into text on the device (stt.worker.ts); the audio
// is never uploaded or stored. Speaking a live answer: Kokoro on the device (tts.worker.ts); a sentence
// it can't make within 1.5 s (still loading, a slow tablet) is said by the device voice, and so is the
// rest of that answer, so one answer never switches voices back and forth.
import { speakable } from '@/lib/speakable';
import { playSamples, speakDevice, type Playback } from './audio';

type Status = 'idle' | 'loading' | 'ready' | 'failed';

function worker(make: () => Worker) {
  let w: Worker | null = null;
  let status: Status = 'idle';
  let progress = 0;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((l) => l());
  return {
    get status() {
      return status;
    },
    get progress() {
      return progress;
    },
    subscribe(l: () => void) {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    get(): Worker {
      if (!w) {
        w = make();
        status = 'loading';
        w.addEventListener('message', (e) => {
          if (e.data.type === 'progress' && typeof e.data.progress === 'number') progress = Math.max(progress, e.data.progress);
          if (e.data.type === 'ready') status = 'ready';
          if (e.data.type === 'error') status = 'failed';
          notify();
        });
        w.postMessage({ type: 'load' });
        notify();
      }
      return w;
    },
  };
}

export const listener = worker(() => new Worker(new URL('./stt.worker.ts', import.meta.url), { type: 'module' }));
export const voice = worker(() => new Worker(new URL('./tts.worker.ts', import.meta.url), { type: 'module' }));

let ids = 0;

/** Starts the mic; stop() returns the recording as 16 kHz mono samples (what Whisper takes). */
export async function record(): Promise<{ stop: () => Promise<Float32Array | null> }> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const rec = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.start();
  return {
    stop: () =>
      new Promise((resolve) => {
        rec.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          try {
            const data = await new Blob(chunks).arrayBuffer();
            const decoded = await new AudioContext().decodeAudioData(data);
            const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * 16000)), 16000);
            const src = off.createBufferSource();
            src.buffer = decoded;
            src.connect(off.destination);
            src.start();
            resolve((await off.startRendering()).getChannelData(0));
          } catch {
            resolve(null);
          }
        };
        rec.stop();
      }),
  };
}

/** What the child said, as text ('' if nothing was understood). */
export function transcribe(audio: Float32Array): Promise<string> {
  const w = listener.get();
  const id = ++ids;
  return new Promise((resolve) => {
    const on = (e: MessageEvent) => {
      if (e.data.type !== 'text' || e.data.id !== id) return;
      w.removeEventListener('message', on);
      resolve(e.data.text);
    };
    w.addEventListener('message', on);
    w.postMessage({ type: 'transcribe', id, audio }, [audio.buffer]);
  });
}

/**
 * A live answer's voice: say(text) queues a sentence (Kokoro starts on it at once) and resolves when
 * it has been spoken. stop() silences it.
 */
export function liveVoice() {
  let device = voice.status !== 'ready';
  let current: Playback | null = null;
  let stopped = false;
  let chain: Promise<unknown> = Promise.resolve();
  const make = (text: string) =>
    new Promise<{ samples: Float32Array; rate: number } | null>((resolve) => {
      if (device) return resolve(null);
      const w = voice.get();
      const id = ++ids;
      const on = (e: MessageEvent) => {
        if (e.data.type !== 'audio' || e.data.id !== id) return;
        w.removeEventListener('message', on);
        resolve(e.data.samples ? { samples: e.data.samples, rate: e.data.rate } : null);
      };
      w.addEventListener('message', on);
      w.postMessage({ type: 'speak', id, text: speakable(text) });
    });
  return {
    say(text: string): Promise<void> {
      const made = make(text);
      const turn = chain.then(async () => {
        if (stopped) return;
        const audio = device ? null : await Promise.race([made, new Promise<null>((r) => setTimeout(() => r(null), 1500))]);
        if (stopped) return;
        if (!audio) device = true;
        current = audio ? playSamples(audio.samples, audio.rate) : speakDevice(text);
        await current.done;
      });
      chain = turn;
      return turn;
    },
    stop() {
      stopped = true;
      current?.stop(300);
    },
  };
}
