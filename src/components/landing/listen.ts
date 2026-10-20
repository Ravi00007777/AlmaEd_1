// The browser's own speech-to-text (Web Speech API: Chrome, Edge, Safari; not Firefox), so a
// student can say a doubt or a quiz answer instead of typing it. Free: no server of ours, no key.

type Recognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  start: () => void;
  abort: () => void;
};

const Ctor = (): (new () => Recognition) | undefined =>
  typeof window === 'undefined'
    ? undefined
    : (window as unknown as { SpeechRecognition?: new () => Recognition }).SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: new () => Recognition }).webkitSpeechRecognition;

/** Whether this browser can listen. Check it in an effect, not while rendering (the server can't). */
export const canListen = () => !!Ctor();

// The mic was refused (or there is none): listening again would fail at once, over and over.
let blocked = false;
export const micBlocked = () => blocked;

/**
 * Listens for one phrase (stops by itself at a pause). Resolves with what it may have heard, best
 * guess first, or [] when nothing was heard, the mic was refused, or it was stopped.
 */
export function listenOnce(): { heard: Promise<string[]>; stop: () => void } {
  const R = Ctor();
  if (!R) return { heard: Promise.resolve([]), stop: () => {} };
  const r = new R();
  r.lang = 'en-IN';
  r.interimResults = false;
  r.maxAlternatives = 3;
  const heard = new Promise<string[]>((resolve) => {
    let got: string[] = [];
    r.onresult = (e) => (got = Array.from(e.results[0] ?? [], (a) => a.transcript.trim()).filter(Boolean));
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed' || e.error === 'audio-capture') blocked = true;
      resolve([]);
    };
    r.onend = () => resolve(got);
  });
  try {
    r.start();
  } catch {
    return { heard: Promise.resolve([]), stop: () => {} };
  }
  return { heard, stop: () => r.abort() };
}
