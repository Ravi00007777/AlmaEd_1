import { auth } from '@/lib/auth';
import { validVoiceToken } from '@/lib/ai-lesson';
import { speak } from '@/lib/tts';

// Student AI class: one line of a doubt's discussion in the teacher's or the cartoon student's human voice (Gemini TTS, paid
// per line). Only lines /api/lesson gave this student (token) are spoken. Any failure answers an
// error and the class uses the device voice for that line instead.
export async function POST(request: Request) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') return new Response(null, { status: 401 });
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return new Response(null, { status: 503 });

  const body = await request.json().catch(() => null);
  const text = typeof body?.text === 'string' ? body.text : '';
  const token = typeof body?.token === 'string' ? body.token : '';
  const who = body?.who === 'student' ? 'student' : 'mentor';
  if (!text || !validVoiceToken(text, session.user.id, token, who)) return new Response(null, { status: 403 });

  try {
    const wav = await speak(text, who, apiKey);
    return new Response(new Uint8Array(wav), { headers: { 'Content-Type': 'audio/wav', 'Cache-Control': 'private, max-age=3600' } });
  } catch (err) {
    console.error('[lesson/voice] failed:', err instanceof Error ? err.message : err);
    return new Response(null, { status: 502 });
  }
}
