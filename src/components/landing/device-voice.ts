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
  // A clip playing means the element is unlocked already: the silence would cut it off.
  if (!playing) {
    a.src = SILENCE;
    a.play().catch(() => {});
  }
  if (deviceVoiceAvailable()) {
    window.speechSynthesis.resume();
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    window.speechSynthesis.speak(u);
  }
}

export type Playing = { done: Promise<'ok' | 'failed'>; stop: () => void };

// Clips downloaded ahead of time, kept in memory as blob URLs: the next line then starts at once,
// with no network wait between lines. null = no such clip (not recorded yet).
const cached = new Map<string, Promise<string | null>>();

// At most this many downloads at a time, in the order asked: on a slow connection the line about to
// play isn't sharing it with the whole lesson.
const AT_ONCE = 4;
let downloading = 0;
const queue: (() => void)[] = [];
const slot = () => new Promise<void>((go) => (downloading < AT_ONCE ? (downloading++, go()) : queue.push(go)));
const freeSlot = () => (queue.length ? queue.shift()!() : downloading--);

/** Downloads a lesson's clips in the background (once each, a few at a time, in order), ready before they are needed. */
export function preloadClips(urls: string[]) {
  for (const url of urls) {
    if (cached.has(url)) continue;
    cached.set(
      url,
      slot()
        .then(() => fetch(url))
        .then((r) => (r.ok && (r.headers.get('content-type') ?? '').startsWith('audio') ? r.blob() : null))
        .then((b) => (b ? URL.createObjectURL(b) : null))
        .catch(() => url) // offline or blocked: let the player try the address itself
        .finally(freeSlot),
    );
  }
}

// How loud each clip is, FPS times a second (0 to 1), so the teacher's mouth can follow the voice:
// worked out from the clip's own audio, never by routing the playing sound through Web Audio (a
// suspended audio context would silence it).
const FPS = 40;
const envelopes = new Map<string, Promise<Float32Array | null>>();
let playing: { url: string; env?: Float32Array | null; src?: string } | null = null;

function envelope(url: string): Promise<Float32Array | null> {
  if (!envelopes.has(url)) {
    envelopes.set(
      url,
      (cached.get(url) ?? Promise.resolve(url))
        .then((src) => (src ? fetch(src).then((r) => r.arrayBuffer()) : null))
        .then((buf) => (buf ? new OfflineAudioContext(1, 1, 44100).decodeAudioData(buf) : null))
        .then((audio) => (audio ? loudness(audio.getChannelData(0), audio.sampleRate) : null))
        .catch(() => null),
    );
  }
  return envelopes.get(url)!;
}

/** Loudness per frame (RMS, smoothed), scaled so the loudest frames are about 1. */
export function loudness(samples: Float32Array, rate: number): Float32Array {
  const size = Math.max(1, Math.round(rate / FPS));
  const n = Math.ceil(samples.length / size);
  const rms = new Float32Array(n);
  for (let f = 0; f < n; f++) {
    let sum = 0;
    const end = Math.min(samples.length, (f + 1) * size);
    for (let i = f * size; i < end; i++) sum += samples[i]! * samples[i]!;
    rms[f] = Math.sqrt(sum / Math.max(1, end - f * size));
  }
  const loud = [...rms].sort((a, b) => a - b)[Math.floor(n * 0.95)] || 1;
  return rms.map((v, f) => Math.min(1, ((rms[f - 1] ?? v) + v + (rms[f + 1] ?? v)) / 3 / loud));
}

/**
 * How far the given clip has played (0 to 1), or null while it hasn't started (or isn't the one
 * playing): the call shows a caption word by word as it is said.
 */
export function clipProgress(url: string): number | null {
  const a = shared;
  if (!a || playing?.url !== url || !playing.src || a.src !== playing.src || !Number.isFinite(a.duration) || a.duration <= 0) return null;
  return Math.min(1, a.currentTime / a.duration);
}

/** How loud the clip playing now is at this moment (0 to 1), or null if unknown (then animate). */
export function voiceLevel(): number | null {
  const a = shared;
  if (!playing?.env || !a || a.paused) return null;
  return playing.env[Math.floor(a.currentTime * FPS)] ?? 0;
}

/**
 * Plays a recorded clip on the unlocked element, from memory when preloaded. Resolves 'failed' at
 * once for a clip that doesn't exist, or if it can't load or start in 12 s (20 s for a server-made line).
 */
// One clip at a time, in the order asked: a clip asked for while another plays waits for it to end
// (the teacher's "Good question!" finishes before the answer's first line; a sorry line before the
// lesson's next line). Taking the element over instead cut the other clip off, and the cut-off line
// later fell back to the device voice: two voices at once, in two different voices.
let turn: Promise<unknown> = Promise.resolve();

export function playClip(url: string): Playing {
  const a = player();
  let settle: (r: 'ok' | 'failed') => void = () => {};
  const done = new Promise<'ok' | 'failed'>((resolve) => (settle = resolve));
  let started = false;
  let stopped = false;
  let over = false;
  const timers: ReturnType<typeof setTimeout>[] = [];
  const now: NonNullable<typeof playing> = { url };
  // The element's events count only once it holds this clip: until then they belong to what it played
  // before (the silent unlock sound, the last line), and taking its "playing" for this clip's start, with
  // its length, ended a slow-loading line early and the next one cut it off.
  let src: string | null = null;
  const mine = () => src !== null && a.src === src;
  const end = (r: 'ok' | 'failed') => {
    if (over) return;
    over = true;
    if (playing === now) playing = null;
    timers.forEach(clearTimeout);
    if (mine()) a.onended = a.onerror = a.onplaying = null;
    settle(r);
  };
  const go = () => {
    if (stopped) return end('ok');
    playing = now;
    envelope(url).then((env) => (now.env = env));
    a.onplaying = () => {
      if (!mine() || started) return;
      started = true;
      // Never longer than the clip itself (plus a little), whatever happens to 'ended'.
      if (Number.isFinite(a.duration)) timers.push(setTimeout(() => end('ok'), (a.duration + 1.5) * 1000));
    };
    a.onended = () => mine() && end('ok');
    a.onerror = () => mine() && end('failed');
    // A recorded clip gets 12 s to start (a slow connection), a line the server makes (/api/) 20 s,
    // counted from its turn: the device voice it would fall back to is silent on some computers.
    timers.push(setTimeout(() => !started && end('failed'), url.startsWith('/api/') ? 20_000 : 12_000));
    (cached.get(url) ?? Promise.resolve(url)).then((clip) => {
      if (stopped || over) return;
      if (!clip) return end('failed'); // not recorded (yet): the caller uses the device voice
      a.src = clip;
      src = a.src; // as the element reports it (absolute)
      now.src = src;
      a.play().catch(() => mine() && end('failed'));
    });
  };
  turn = turn.then(go).then(() => done);
  return {
    done,
    stop: () => {
      stopped = true;
      // Only its own sound: the element may already be playing the next clip.
      if (mine()) a.pause();
      end('ok');
    },
  };
}

// Voices on the device itself start at once and work offline. Chrome's online "Google …" voices
// often start late or not at all, so they only win when there is nothing local.
// Women's and girls' voices on phones, tablets and computers (the teacher is a young girl, like the
// recorded voice): first for the teacher, whatever their accent, never a man's (e.g. macOS's Rishi).
const FEMALE = /female|woman|girl|veena|isha|heera|neerja|kalpana|swara|aditi|raveena|lekha|samantha|karen|moira|tessa|fiona|victoria|allison|ava|susan|zira|hazel|catherine|serena|kate|joanna|salli|kimberly|ivy|aria|jenny|libby|sonia|natasha|clara|emma/i;

// The class's language (the AI class picker): Hindi lines need a Hindi voice; Hinglish (Hindi in Roman
// script) reads best in an Indian English voice, else a Hindi one.
type VoiceLang = 'en' | 'hi' | 'hinglish';
let voiceLang: VoiceLang = 'en';
export function setVoiceLanguage(lang: VoiceLang) {
  voiceLang = lang;
}
const LANG_OK: Record<VoiceLang, (l: string) => boolean> = {
  en: (l) => l.startsWith('en'),
  hi: (l) => l.startsWith('hi'),
  hinglish: (l) => l === 'en-in' || l.startsWith('hi') || l.startsWith('en'),
};

function ranked(female = false): SpeechSynthesisVoice[] {
  if (!deviceVoiceAvailable()) return [];
  const lang = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-').toLowerCase();
  const score = (v: SpeechSynthesisVoice) =>
    (female && FEMALE.test(v.name) ? 20 : 0) +
    (v.localService ? 5 : 0) +
    (lang(v) === 'en-in' ? 4 : 0) +
    (voiceLang === 'hinglish' && lang(v) === 'en-in' ? 30 : voiceLang === 'hinglish' && lang(v).startsWith('hi') ? 25 : 0) +
    (NATURAL.test(v.name) ? 3 : 0);
  return window.speechSynthesis
    .getVoices()
    .filter((v) => LANG_OK[voiceLang](lang(v)) && !NOVELTY.test(v.name))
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

// Voices that never started speaking here (some are listed but don't work, e.g. macOS's Rishi on some
// Macs): skipped for the rest of the visit, so that speaker moves to a voice that does.
const silent = new Set<string>();

function pick(who: 'mentor' | 'student'): SpeechSynthesisVoice | null {
  const voices = ranked(who === 'mentor').filter((v) => !silent.has(v.name));
  return (who === 'mentor' ? voices[0] : voices.find((v) => v.name !== voices[0]?.name) ?? voices[0]) ?? null;
}

/** Speaks a caption on the device. Resolves when it ends, fails, or overruns its expected length. */
export function sayOnDevice(text: string, who: 'mentor' | 'student'): Playing {
  if (!deviceVoiceAvailable()) return { done: Promise.resolve('failed'), stop: () => {} };
  const synth = window.speechSynthesis;
  // A line in one go, so it flows without gaps; Chrome stops utterances after ~15 s, so a long one
  // (more than about 10 s of speech) goes sentence by sentence.
  const said = speakable(text);
  const parts = said.length <= 180 ? [said] : (said.match(/[^.!?]+[.!?]*/g)?.map((p) => p.trim()).filter(Boolean) ?? []);
  let stopped = false;
  let current: SpeechSynthesisUtterance | null = null;

  // 'silent': the voice never started (a stuck queue is cleared, so the next try isn't stuck behind it).
  const sayPart = (part: string, voice: SpeechSynthesisVoice | null) =>
    new Promise<'ok' | 'failed' | 'silent'>((resolve) => {
      const u = new SpeechSynthesisUtterance(part);
      u.voice = voice;
      u.lang = voice?.lang ?? (voiceLang === 'hi' ? 'hi-IN' : 'en-IN');
      // The teacher: a young, cheerful girl's voice (higher and a little quicker), like her recordings.
      u.rate = 1.05;
      u.pitch = who === 'mentor' ? 1.5 : 1.3;
      current = u;
      speaking.add(u);
      let overrun: ReturnType<typeof setTimeout> | undefined;
      const finish = (r: 'ok' | 'failed' | 'silent') => {
        clearTimeout(noStart);
        clearTimeout(overrun);
        speaking.delete(u);
        resolve(r);
      };
      // Still "speaking" long after it should have finished: move on.
      u.onstart = () => {
        clearTimeout(noStart);
        overrun = setTimeout(() => finish('ok'), 4000 + part.length * 120);
      };
      u.onend = () => finish('ok');
      u.onerror = () => finish('failed');
      const noStart = setTimeout(() => {
        synth.cancel();
        finish('silent');
      }, 3000);
      synth.resume();
      synth.speak(u);
    });

  const done = (async () => {
    await voicesReady();
    // Clear anything left over, then give Chrome a moment: speak() right after cancel() is dropped.
    if (synth.speaking || synth.pending) {
      synth.cancel();
      await new Promise((r) => setTimeout(r, 60));
    }
    for (const part of parts) {
      // Up to 3 voices for a line, dropping each that stays silent.
      for (let tries = 0; ; tries++) {
        if (stopped) return 'ok' as const;
        const voice = pick(who);
        const r = await sayPart(part, voice);
        if (r === 'ok') break;
        if (r === 'failed' || !voice || tries === 2) return 'failed' as const;
        silent.add(voice.name);
        await new Promise((res) => setTimeout(res, 60));
      }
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
