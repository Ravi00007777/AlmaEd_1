// Voices for the home page's cartoon class, from Google's Gemini text-to-speech (free tier).
// The text is read word for word, so the speaking style goes in a separate speech_metadata
// annotation (Gemini's interactions API): written into the text, it would be read out loud.
// Used by scripts/voice-lessons.ts to record the built-in lessons, and live by /api/lesson/voice for
// the AI class's doubt answers (that needs a paid key: the free tier allows about 10 lines a day).
import { speakable } from './speakable';

const MODEL = process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-tts';

export const VOICES = {
  mentor: {
    // Like the girl explorer of children's TV adventures (the owner asked for Dora the Explorer): a
    // confident, warm, energetic girl who talks to the child at home, asks for help, waits, cheers. Not
    // squeaky or babyish (a "child" voice was too young). No character's name is used.
    name: process.env.GEMINI_VOICE_MENTOR || 'Leda',
    style:
      'a confident, energetic girl explorer of about eight on a big adventure, hosting a children\'s TV show; a warm, clear, bright voice with a light Spanish accent, never squeaky or babyish; she speaks straight to the child watching at home with big enthusiasm and strong emphasis on key words, asks them to help, and after each question she waits with a hopeful pause as if listening for their answer, then cheers; steady and very clear for a young child',
  },
  student: {
    // Almo, a boy, so he never sounds like the teacher (scripts/teacher-voices.ts records his lines too).
    name: process.env.GEMINI_VOICE_STUDENT || 'Puck',
    style: 'a curious, cheerful Indian school boy of about eleven in a live class, thinking out loud; natural, a little unsure when he asks, genuinely excited when something clicks',
  },
} as const;

/** The teacher's style for her Hindi and Hinglish lines: the same girl, speaking the way Indian children hear it. */
export const MENTOR_STYLE_IN = {
  hi: "a confident, energetic girl explorer of about eight hosting a children's TV show in India; she speaks natural, clear, warm Hindi with Indian pronunciation, never squeaky or babyish, with big enthusiasm and strong emphasis on key words; she asks the child to help, waits with a hopeful pause, then cheers; steady and very clear for a young child",
  hinglish: "a confident, energetic girl explorer of about eight hosting a children's TV show in India; she speaks natural Hinglish, Hindi with English maths words the way Indian kids and teachers talk, warm and clear with Indian pronunciation, never squeaky or babyish; big enthusiasm, a hopeful pause after each question, then cheers; steady and very clear for a young child",
} as const;

/** One line of the class, spoken. Returns WAV audio. Throws on HTTP or network errors. */
export async function speak(text: string, who: keyof typeof VOICES, apiKey: string, waitMs = 30_000, model = MODEL, style?: string): Promise<Buffer> {
  const voice = { ...VOICES[who], ...(style ? { style } : {}) };
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      model,
      input: [{ type: 'user_input', content: [{ type: 'text', text: speakable(text), annotations: [{ type: 'speech_metadata', style: voice.style }] }] }],
      response_format: { type: 'audio' },
      generation_config: { speech_config: [{ voice: voice.name }] },
    }),
    signal: AbortSignal.timeout(waitMs),
  });
  if (!res.ok) throw new Error(`Gemini TTS HTTP ${res.status}: ${(await res.text()).slice(0, 2000)}`);
  const data = await res.json();
  const part = data?.steps?.[0]?.content?.find?.((c: { type?: string }) => c.type === 'audio');
  if (!part?.data) throw new Error('Gemini TTS returned no audio');
  const audio = Buffer.from(part.data, 'base64');
  // Raw PCM (audio/L16) gets a WAV header; WAV passes through.
  return String(part.mime_type).includes('wav') ? audio : pcmToWav(audio, Number(/rate=(\d+)/.exec(part.mime_type)?.[1] ?? 24000));
}

/**
 * The same line from a voice model that doesn't take a speaking-style note (Gemini 2.5 and 3.1 voice
 * models): the style goes in front of the line as an instruction, which these models act on rather
 * than read. In case one reads it out anyway, a clip much longer than the line takes is refused.
 */
export async function speakPrompted(text: string, who: keyof typeof VOICES, apiKey: string, model: string, waitMs = 30_000, style?: string): Promise<Buffer> {
  const voice = { ...VOICES[who], ...(style ? { style } : {}) };
  const said = speakable(text);
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `Say this in the voice of ${voice.style}:\n\n${said}` }] }],
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice.name } } } },
    }),
    signal: AbortSignal.timeout(waitMs),
  });
  if (!res.ok) throw new Error(`Gemini TTS HTTP ${res.status}: ${(await res.text()).slice(0, 2000)}`);
  const data = await res.json();
  const part = data?.candidates?.[0]?.content?.parts?.find?.((p: { inlineData?: { data?: string } }) => p.inlineData?.data)?.inlineData;
  if (!part?.data) throw new Error('Gemini TTS returned no audio');
  const rate = Number(/rate=(\d+)/.exec(part.mimeType ?? '')?.[1] ?? 24000);
  const pcm = Buffer.from(part.data, 'base64');
  // A slow, clear young voice says about 12 characters a second; the instruction read out would add ~15 s.
  const seconds = pcm.length / 2 / rate;
  if (seconds > said.length / 8 + 4) throw new Error(`Gemini TTS read the instruction out (${seconds.toFixed(1)} s for ${said.length} characters)`);
  return pcmToWav(pcm, rate);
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
