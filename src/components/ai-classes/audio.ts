'use client';
// AI general classes: Almo's voice in the browser. Narration (static files) and doubt answers
// (Kokoro samples) play through one Web Audio graph: source → gain (for fading out) → analyser (its
// loudness moves Almo's mouth) → speakers. speechSynthesis is the last resort, with a flapping mouth.

let ctx: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
const buffers = new Map<string, Promise<AudioBuffer | null>>();
let synthSpeaking = false;

function graph() {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
    analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.connect(ctx.destination);
  }
  return { ctx, analyser: analyser! };
}

/** Call from a tap (Start, Raise hand): iPad Safari and Chrome only allow sound after one. */
export function unlockAudio() {
  const { ctx } = graph();
  if (ctx.state !== 'running') void ctx.resume();
}

/** Downloads and decodes a clip once; later plays start at once. */
export function loadClip(url: string): Promise<AudioBuffer | null> {
  let p = buffers.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status}`))))
      .then((data) => graph().ctx.decodeAudioData(data))
      .catch(() => null);
    buffers.set(url, p);
  }
  return p;
}

/** How loud Almo is right now, 0 to 1. */
export function voiceLevel(): number {
  if (synthSpeaking) return 0.35 + 0.35 * Math.sin(performance.now() / 70);
  if (!analyser) return 0;
  const data = new Uint8Array(analyser.fftSize);
  analyser.getByteTimeDomainData(data);
  let sum = 0;
  for (const v of data) sum += ((v - 128) / 128) ** 2;
  return Math.min(1, Math.sqrt(sum / data.length) * 5);
}

export type Playback = {
  // 'ended' when it played to the end, 'stopped' when stop() cut it, 'failed' when it couldn't play.
  done: Promise<'ended' | 'stopped' | 'failed'>;
  // Seconds played so far.
  elapsed: () => number;
  // Fades out over `fadeMs` and stops.
  stop: (fadeMs?: number) => void;
};

const silent = (result: 'failed' | 'stopped'): Playback => ({ done: Promise.resolve(result), elapsed: () => 0, stop: () => {} });

/** Plays decoded audio (a clip, or Kokoro's samples). */
export function playBuffer(buffer: AudioBuffer): Playback {
  const { ctx, analyser } = graph();
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  source.buffer = buffer;
  source.connect(gain).connect(analyser);
  let stopped = false;
  const startedAt = ctx.currentTime;
  const done = new Promise<'ended' | 'stopped'>((resolve) => {
    source.onended = () => {
      gain.disconnect();
      resolve(stopped ? 'stopped' : 'ended');
    };
  });
  source.start();
  return {
    done,
    elapsed: () => ctx.currentTime - startedAt,
    stop: (fadeMs = 300) => {
      if (stopped) return;
      stopped = true;
      const now = ctx.currentTime;
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0, now + fadeMs / 1000);
      source.stop(now + fadeMs / 1000);
    },
  };
}

/** Plays a pre-rendered clip; null if it couldn't be loaded. */
export async function playClip(url: string, signal?: AbortSignal): Promise<Playback | null> {
  const buffer = await loadClip(url);
  if (signal?.aborted) return silent('stopped');
  return buffer ? playBuffer(buffer) : null;
}

/** Plays Kokoro's output (mono float samples). */
export function playSamples(samples: Float32Array, rate: number): Playback {
  const { ctx } = graph();
  const buffer = ctx.createBuffer(1, samples.length, rate);
  buffer.getChannelData(0).set(samples);
  return playBuffer(buffer);
}

/** The device's own voice: the fallback when Kokoro can't speak in time. */
export function speakDevice(text: string): Playback {
  if (typeof speechSynthesis === 'undefined') return silent('failed');
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-IN';
  u.rate = 0.95;
  let stopped = false;
  const start = performance.now();
  const done = new Promise<'ended' | 'stopped' | 'failed'>((resolve) => {
    u.onend = () => resolve(stopped ? 'stopped' : 'ended');
    u.onerror = () => resolve(stopped ? 'stopped' : 'failed');
  });
  synthSpeaking = true;
  void done.finally(() => (synthSpeaking = false));
  speechSynthesis.speak(u);
  return {
    done,
    elapsed: () => (performance.now() - start) / 1000,
    stop: () => {
      stopped = true;
      speechSynthesis.cancel();
    },
  };
}
