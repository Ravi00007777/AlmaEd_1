// Playing the cartoon class's voices in the browser: recorded clips (public/voice) and, for lines
// without one (AI-written lessons, built-in lines not recorded yet), the visitor's own device
// voice (Web Speech API), preferring a natural Indian-English voice.
//
// Browsers only let a page make sound after a tap, and phones (iOS Safari) only for an audio
// element that was played during that tap: `unlockAudio()` runs inside the "Tap to hear the
// class" tap, and every clip then plays on that same element. Every voice has a watchdog, so a
// clip that never loads or speech that stalls (Chrome drops speech right after cancel(), cuts long
// utterances, and loses ones nothing references) moves the class on instead of freezing it.
import { speakable } from '@/lib/speakable';

const NATURAL = /natural|neural|enhanced|premium|online|siri/i;
// Novelty and robotic character voices some systems list as English (macOS has dozens).
const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|fred|good news|jester|junior|organ|ralph|superstar|trinoids|whisper|wobble|zarvox|grandma|grandpa|rocko|eddy|flo\b|reed|sandy|shelley|kathy/i;

// A tenth of a second of silence (WAV), played during the unlocking tap.
const SILENCE =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQQAAACAgICA';

let shared: HTMLAudioElement | null = null;
const player = () => (shared ??= new Audio());

export const deviceVoiceAvailable = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Call inside the tap that turns sound on: lets clips and device speech play afterwards. */
export function unlockAudio() {
  const a = player();
  a.src = SILENCE;
  a.play().catch(() => {});
  if (deviceVoiceAvailable()) {
    window.speechSynthesis.resume();
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    window.speechSynthesis.speak(u);
  }
}

type Playing = { done: Promise<'ok' | 'failed'>; stop: () => void };

// Clips downloaded ahead of time, kept in memory as blob URLs: the next line then starts at once,
// with no network wait between lines. null = no such clip (not recorded yet).
const cached = new Map<string, Promise<string | null>>();

/** Downloads a lesson's clips in the background (once each), ready before they are needed. */
export function preloadClips(urls: string[]) {
  for (const url of urls) {
    if (cached.has(url)) continue;
    cached.set(
      url,
      fetch(url)
        .then((r) => (r.ok && (r.headers.get('content-type') ?? '').startsWith('audio') ? r.blob() : null))
        .then((b) => (b ? URL.createObjectURL(b) : null))
        .catch(() => url), // offline or blocked: let the player try the address itself
    );
  }
}

/**
 * Plays a recorded clip on the unlocked element, from memory when preloaded. Resolves 'failed' at
 * once for a clip that doesn't exist, or if it can't load or start in 5 s.
 */
export function playClip(url: string): Playing {
  const a = player();
  let settle: (r: 'ok' | 'failed') => void = () => {};
  const done = new Promise<'ok' | 'failed'>((resolve) => (settle = resolve));
  let started = false;
  const timers: ReturnType<typeof setTimeout>[] = [];
  const end = (r: 'ok' | 'failed') => {
    timers.forEach(clearTimeout);
    a.onended = a.onerror = a.onplaying = null;
    settle(r);
  };
  a.onplaying = () => {
    started = true;
    // Never longer than the clip itself (plus a little), whatever happens to 'ended'.
    if (Number.isFinite(a.duration)) timers.push(setTimeout(() => end('ok'), (a.duration + 1.5) * 1000));
  };
  a.onended = () => end('ok');
  a.onerror = () => end('failed');
  timers.push(setTimeout(() => !started && end('failed'), 5000));
  let stopped = false;
  (cached.get(url) ?? Promise.resolve(url)).then((src) => {
    if (stopped) return;
    if (!src) return end('failed'); // not recorded (yet): the caller uses the device voice
    a.src = src;
    a.play().catch(() => end('failed'));
  });
  return {
    done,
    stop: () => {
      stopped = true;
      a.pause();
      end('ok');
    },
  };
}

// Voices on the device itself start at once and work offline. Chrome's online "Google …" voices
// often start late or not at all, so they only win when there is nothing local.
function ranked(): SpeechSynthesisVoice[] {
  if (!deviceVoiceAvailable()) return [];
  const score = (v: SpeechSynthesisVoice) =>
    (v.localService ? 5 : 0) + (v.lang.replace('_', '-') === 'en-IN' ? 4 : 0) + (NATURAL.test(v.name) ? 3 : 0);
  return window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang.toLowerCase().startsWith('en') && !NOVELTY.test(v.name))
    .sort((a, b) => score(b) - score(a));
}

// Chrome fills the voice list only after a moment ('voiceschanged'); wait for it, up to 1.5 s.
function voicesReady(): Promise<void> {
  const synth = window.speechSynthesis;
  if (synth.getVoices().length) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      synth.removeEventListener('voiceschanged', done);
      clearTimeout(t);
      resolve();
    };
    const t = setTimeout(done, 1500);
    synth.addEventListener('voiceschanged', done);
  });
}

// Utterances being spoken: referenced here so Chrome can't garbage-collect them mid-sentence.
const speaking = new Set<SpeechSynthesisUtterance>();

/** Speaks a caption on the device. Resolves when it ends, fails, or overruns its expected length. */
export function sayOnDevice(text: string, who: 'mentor' | 'student'): Playing {
  if (!deviceVoiceAvailable()) return { done: Promise.resolve('failed'), stop: () => {} };
  const synth = window.speechSynthesis;
  let voice: SpeechSynthesisVoice | null = null;
  // Chrome stops long utterances after ~15 s: speak sentence by sentence.
  const parts = speakable(text).match(/[^.!?]+[.!?]*/g)?.map((p) => p.trim()).filter(Boolean) ?? [];
  let stopped = false;
  let current: SpeechSynthesisUtterance | null = null;

  const sayPart = (part: string) =>
    new Promise<boolean>((resolve) => {
      const u = new SpeechSynthesisUtterance(part);
      u.voice = voice;
      u.lang = voice?.lang ?? 'en-IN';
      u.rate = who === 'mentor' ? 0.95 : 1.05;
      u.pitch = who === 'mentor' ? 0.95 : 1.3;
      current = u;
      speaking.add(u);
      let started = false;
      const finish = (ok: boolean) => {
        clearTimeout(noStart);
        clearTimeout(overrun);
        speaking.delete(u);
        resolve(ok);
      };
      u.onstart = () => (started = true);
      u.onend = () => finish(true);
      u.onerror = () => finish(false);
      // Never started (a stuck queue: cleared, so the next line isn't stuck behind it), or still
      // "speaking" long after it should have finished.
      const noStart = setTimeout(() => {
        if (started) return;
        synth.cancel();
        finish(false);
      }, 6000);
      const overrun = setTimeout(() => finish(true), 4000 + part.length * 120);
      synth.resume();
      synth.speak(u);
    });

  const done = (async () => {
    await voicesReady();
    const voices = ranked();
    voice = (who === 'mentor' ? voices[0] : voices.find((v) => v.name !== voices[0]?.name) ?? voices[0]) ?? null;
    // Clear anything left over, then give Chrome a moment: speak() right after cancel() is dropped.
    if (synth.speaking || synth.pending) {
      synth.cancel();
      await new Promise((r) => setTimeout(r, 60));
    }
    for (const part of parts) {
      if (stopped) return 'ok' as const;
      if (!(await sayPart(part))) return 'failed' as const;
    }
    return 'ok' as const;
  })();

  return {
    done,
    stop: () => {
      stopped = true;
      if (current) speaking.delete(current);
      synth.cancel();
    },
  };
}
