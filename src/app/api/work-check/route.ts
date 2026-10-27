import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { CHECKS_PER_DAY, checkWork } from '@/lib/work-check';
import { trialOver } from '@/lib/trial';

// Student AI class: "Check my work". The student's photo (made small in the browser) is marked by the
// AI and the marks come straight back; the photo isn't stored. CHECKS_PER_DAY a student, counted with
// the batch doubt chat's photo checks (AiLessonUse, visitor photo:<id>).
export async function POST(request: Request) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') return NextResponse.json({ error: 'Students only.' }, { status: 401 });
  if (trialOver(session.user.trialEndsAt)) return NextResponse.json({ error: 'Your free trial has ended.' }, { status: 403 });
  const form = await request.formData().catch(() => null);
  const photo = form?.get('photo');
  if (!(photo instanceof File) || !photo.type.startsWith('image/') || photo.size > 4_000_000)
    return NextResponse.json({ error: 'Send one photo (up to 4 MB).' }, { status: 400 });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: 'The AI check is off right now.' });
  const visitor = `photo:${session.user.id}`;
  const used = await prisma.aiLessonUse.count({ where: { visitor, createdAt: { gt: new Date(Date.now() - 24 * 3600e3) } } });
  if (used >= CHECKS_PER_DAY) return NextResponse.json({ error: `You have used your ${CHECKS_PER_DAY} photo checks today. Try again tomorrow.` });

  try {
    const note = form?.get('note');
    const check = await checkWork(Buffer.from(await photo.arrayBuffer()), photo.type, apiKey, typeof note === 'string' ? note : undefined);
    await prisma.aiLessonUse.create({ data: { visitor } });
    return NextResponse.json({ check, left: CHECKS_PER_DAY - used - 1 });
  } catch (err) {
    console.error('[work-check] AI class photo failed:', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'The AI couldn’t check this photo. Try a clearer photo.' });
  }
}
