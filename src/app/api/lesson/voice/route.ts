import { auth } from '@/lib/auth';
import { validVoiceToken } from '@/lib/ai-lesson';
import { speakPiper } from '@/lib/piper-voice';
import { trialOver } from '@/lib/trial';

// Student AI class: one teacher line of a live doubt's answer, in Piper "kristin" on this server (free,
// about 0.3 s a line), so an answer starts within 3 s. Not Gemini's voice: it takes 5-10 s a line
// (and the free key allows ~10 a day). Only lines /api/lesson gave this student (token) are spoken.
// GET, so the class can download every line of an answer at once. If it fails it answers an error
// and the class uses the device voice for that line.
// Made in Mumbai, near the students: the reply is a big WAV, and from the app's region (iad1) each
// line took about a second more to reach India. No database here (the session is a JWT).
export const preferredRegion = 'bom1';

export async function GET(request: Request) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') return new Response(null, { status: 401 });
  if (trialOver(session.user.trialEndsAt)) return new Response(null, { status: 403 });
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
    return new Response(new Uint8Array(speakPiper(text)), { headers: { 'Content-Type': 'audio/wav', 'Cache-Control': 'private, max-age=86400' } });
  } catch (err) {
    console.error('[lesson/voice] failed:', err instanceof Error ? err.message : err);
    return new Response(null, { status: 502 });
  }
}
