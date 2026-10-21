// Voices for the home page's cartoon class, from Google's Gemini text-to-speech (free tier).
// The text is read word for word, so the speaking style goes in a separate speech_metadata
// annotation (Gemini's interactions API): written into the text, it would be read out loud.
// Used by scripts/voice-lessons.ts to record the built-in lessons, and live by /api/lesson/voice for
// the AI class's doubt answers (that needs a paid key: the free tier allows about 10 lines a day).
import { speakable } from './speakable';

const MODEL = process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-tts';

export const VOICES = {
  mentor: {
    // A cheerful little girl on an adventure, teaching the child at home: high, bright, sing-song,
    // asks them to help and waits for the answer, then cheers.
    name: process.env.GEMINI_VOICE_MENTOR || 'Leda',
    style:
      'a cheerful little girl about seven years old on a big adventure, teaching her friend watching at home; a high, bright, very excited, sing-song voice; she talks straight to the child, asks them to help, and after each question she waits with a long, hopeful pause as if listening for their answer, then cheers; slow and very clear for a young child',
  },
  student: {
    // Almo, a boy, so he never sounds like the teacher (scripts/teacher-voices.ts records his lines too).
    name: process.env.GEMINI_VOICE_STUDENT || 'Puck',
    style: 'a curious, cheerful Indian school boy of about eleven in a live class, thinking out loud; natural, a little unsure when he asks, genuinely excited when something clicks',
  },
} as const;

/** One line of the class, spoken. Returns WAV audio. Throws on HTTP or network errors. */
export async function speak(text: string, who: keyof typeof VOICES, apiKey: string, waitMs = 30_000): Promise<Buffer> {
  const voice = VOICES[who];
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      model: MODEL,
      input: [{ type: 'user_input', content: [{ type: 'text', text: speakable(text), annotations: [{ type: 'speech_metadata', style: voice.style }] }] }],
      response_format: { type: 'audio' },
      generation_config: { speech_config: [{ voice: voice.name }] },
    }),
    signal: AbortSignal.timeout(waitMs),
  });
  if (!res.ok) throw new Error(`Gemini TTS HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  const part = data?.steps?.[0]?.content?.find?.((c: { type?: string }) => c.type === 'audio');
  if (!part?.data) throw new Error('Gemini TTS returned no audio');
  const audio = Buffer.from(part.data, 'base64');
  // Raw PCM (audio/L16) gets a WAV header; WAV passes through.
  return String(part.mime_type).includes('wav') ? audio : pcmToWav(audio, Number(/rate=(\d+)/.exec(part.mime_type)?.[1] ?? 24000));
}

export function pcmToWav(pcm: Buffer, rate: number) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); // PCM
  h.writeUInt16LE(1, 22); // mono
  h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
