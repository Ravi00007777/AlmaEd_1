import { auth } from '@/lib/auth';
import { validVoiceToken } from '@/lib/ai-lesson';
import { speakPiper } from '@/lib/piper-voice';
import { speak } from '@/lib/tts';

// Student AI class: one teacher line of a live doubt's answer, in the teacher's voice: Gemini's (the
// class's recorded lines are in it too; 5-10 s a line, needs a paid key for more than ~10 a day), else
// Piper "joe" on this server (free, about a second). Only lines /api/lesson gave this student (token)
// are spoken. GET, so the class can download every line of an answer at once. If both fail it answers
// an error and the class uses the device voice for that line.
// Made in Mumbai, near the students: the reply is a big WAV, and from the app's region (iad1) each
// line took about a second more to reach India. No database here (the session is a JWT).
export const preferredRegion = 'bom1';

export async function GET(request: Request) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') return new Response(null, { status: 401 });
  const params = new URL(request.url).searchParams;
  // ?warm=1, when a student joins: loads the voice now, so the first answer isn't kept waiting for it.
  if (params.has('warm')) {
    speakPiper('Hi');
    return new Response(null, { status: 204 });
  }
  const text = params.get('text') ?? '';
  const token = params.get('token') ?? '';
  if (!text || !validVoiceToken(text, session.user.id, token, 'mentor')) return new Response(null, { status: 403 });

  try {
    const apiKey = process.env.GEMINI_API_KEY;
    const gemini = apiKey
      ? await speak(text, 'mentor', apiKey, 12_000).catch((err) => {
          console.warn('[lesson/voice] Gemini voice failed, using Piper:', err instanceof Error ? err.message.slice(0, 120) : err);
          return null;
        })
      : null;
    return new Response(new Uint8Array(gemini ?? speakPiper(text)), { headers: { 'Content-Type': 'audio/wav', 'Cache-Control': 'private, max-age=86400' } });
  } catch (err) {
    console.error('[lesson/voice] failed:', err instanceof Error ? err.message : err);
    return new Response(null, { status: 502 });
  }
}
