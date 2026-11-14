import { createHmac, timingSafeEqual } from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { askJson } from '@/lib/ai-json';

// Meet notes: the AlmaED Chrome extension (extension/ in this repo) saves Meet's live captions in the
// teacher's browser and posts them here; Gemini then writes a short analysis of the class. Speakers
// are labelled Teacher / Student / Student 2 in the browser, so no names leave the teacher's laptop.

export type Line = { s: string; t: string };
export type Analysis = {
  summary: string;
  topics: string[];
  studentQuestions: string[];
  homework: string;
  engagement: string;
  teacherShare: number; // % of words spoken by the teacher, worked out in code
};

const secret = () => process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET || '';
// Signed over the password hash too, so changing the password turns an old token off.
const sign = (teacherId: string, passwordHash: string) =>
  createHmac('sha256', secret()).update(`meet-notes|${teacherId}|${passwordHash}`).digest('base64url');

/** The token a teacher pastes into the extension once. */
export const meetNotesToken = (teacherId: string, passwordHash: string | null) => `${teacherId}.${sign(teacherId, passwordHash ?? '')}`;

/** The teacher a token belongs to, or null. */
export async function teacherFromToken(token: string) {
  const [id, sig] = token.split('.');
  if (!id || !sig || !secret()) return null;
  const user = await prisma.user.findUnique({ where: { id }, select: { id: true, role: true, isActive: true, passwordHash: true } });
  if (!user || user.role !== 'TEACHER' || !user.isActive) return null;
  const want = Buffer.from(sign(id, user.passwordHash ?? ''));
  const got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got) ? user.id : null;
}

const MEET_CODE = /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/;
/** The teacher's class on this Meet nearest to `at` (an hour either side), or null. */
export async function classForMeet(teacherId: string, meetCode: string, at: Date) {
  if (!MEET_CODE.test(meetCode)) return null;
  const classes = await prisma.class.findMany({
    where: {
      OR: [{ batch: { teacherId } }, { takenById: teacherId }, { batch: { coTeachers: { some: { teacherId } } } }],
      status: { in: ['SCHEDULED', 'COMPLETED'] },
      scheduledAt: { gte: new Date(at.getTime() - 3600e3), lte: new Date(at.getTime() + 3600e3) },
    },
    select: { id: true, scheduledAt: true, meetLink: true, batch: { select: { meetLink: true } } },
  });
  return (
    classes
      .filter((c) => (c.meetLink ?? c.batch.meetLink).includes(meetCode))
      .sort((a, b) => Math.abs(a.scheduledAt.getTime() - at.getTime()) - Math.abs(b.scheduledAt.getTime() - at.getTime()))[0]?.id ?? null
  );
}

// Contact details never get stored, even if someone reads a number out in class.
const scrub = (t: string) => t.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[removed]').replace(/\d[\d\-\s().]{5,}\d/g, (m) => (m.replace(/\D/g, '').length >= 7 ? '[removed]' : m));

/** Cleans what the extension sent: known speaker labels only, capped sizes. */
export function cleanLines(raw: unknown): Line[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 3000)
    .map((l) => ({ s: String(l?.s ?? ''), t: scrub(String(l?.t ?? '').trim().slice(0, 1000)) }))
    .filter((l) => /^(Teacher|Student( \d+)?)$/.test(l.s) && l.t);
}

/** % of words spoken by the teacher. */
export function teacherShare(lines: Line[]) {
  const words = (ls: Line[]) => ls.reduce((n, l) => n + l.t.split(/\s+/).filter(Boolean).length, 0);
  const all = words(lines);
  return all ? Math.round((100 * words(lines.filter((l) => l.s === 'Teacher'))) / all) : 0;
}

const SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    topics: { type: 'array', items: { type: 'string' } },
    studentQuestions: { type: 'array', items: { type: 'string' } },
    homework: { type: 'string' },
    engagement: { type: 'string' },
  },
  required: ['summary', 'topics', 'studentQuestions', 'homework', 'engagement'],
};
const QUIET_MS = 20 * 60e3; // no new captions for 20 minutes: the class is over
const PER_RUN = 1; // one AI call a run keeps the cron inside its 30 s

/** Transcripts of finished classes without an analysis yet: one Gemini call each. */
export async function analyseTranscripts(now = new Date()) {
  const todo = await prisma.classTranscript.findMany({
    where: { analysedAt: null, updatedAt: { lt: new Date(now.getTime() - QUIET_MS) } },
    orderBy: { updatedAt: 'asc' },
    take: PER_RUN,
  });
  const done: string[] = [];
  for (const tr of todo) {
    const lines = tr.lines as Line[];
    const text = lines.map((l) => `${l.s}: ${l.t}`).join('\n').slice(-40000);
    const r = await askJson<Omit<Analysis, 'teacherShare'>>(
      'You review an online tuition class for Indian school students from its live captions (speakers are Teacher and Student; captions may have errors and mixed Hindi-English). Be brief, factual and kind. Plain text, no LaTeX.',
      `Captions:\n${text}\n\nGive: summary (2-3 sentences of what was taught), topics (up to 6), studentQuestions (questions the student asked, up to 6), homework (what was set, or "None mentioned"), engagement (one sentence on how much the student took part).`,
      SCHEMA,
    );
    // A failed call is retried next run; an empty transcript is closed off with nothing to show.
    if (!r && lines.length) continue;
    const analysis: Analysis | null = r ? { ...r, teacherShare: teacherShare(lines) } : null;
    await prisma.classTranscript.update({ where: { classId: tr.classId }, data: { analysis: analysis ?? undefined, analysedAt: now } });
    done.push(`${tr.classId}:analysis`);
  }
  return done;
}

