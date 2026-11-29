import { createHmac, timingSafeEqual } from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { askJson } from '@/lib/ai-json';
import { sendEmails } from '@/lib/notify';
import { classReportTeacher } from '@/lib/email-templates';
import { band, emailCriticalClass, emailFamilySummary } from '@/lib/class-reports';
import { afterClassReport, aiSettings } from '@/lib/ai-settings';

// Meet notes: the AlmaED Chrome extension (extension/ in this repo) records the teacher's own
// microphone during a Meet class and posts it in 1-minute pieces (/api/meet-notes, table class_audio);
// after class Gemini listens to all of it and writes a short analysis, and the audio is deleted.
// Or the teacher pastes the notes Gemini wrote in Meet (meet-notes-actions.ts).

export type Line = { s: string; t: string };
// Class health: what admin should look at, with the words from the class that show it.
export type Flag = { level: 'critical' | 'review' | 'monitor'; what: string; quote: string };
// The parts of class health the AI scores 0-10 (like Wise's measures), for the teacher scorecard.
export const MEASURES = { rapport: 'Rapport', studentTalk: 'Student talk time', clarity: 'Clear explanation', checking: 'Checking understanding', pacing: 'Aim and pacing' } as const;
export type Measure = keyof typeof MEASURES;
// Admin's review on Class reports: flags that aren't true (by index) stop counting, plus a note.
export type Review = { at: string; note?: string; notTrue?: number[] };
export type Analysis = {
  summary: string;
  topics: string[];
  studentQuestions: string[];
  homework: string;
  engagement: string;
  strengths: string[]; // for the teacher: what went well
  improve: string[]; // for the teacher: what to do better next class
  teacherShare: number | null; // % of words spoken by the teacher: older caption reports only (null for notes and voice)
  score?: number; // class health out of 100 (reports made before it have none)
  flags?: Flag[]; // for admin only: never shown or emailed to the teacher
  measures?: Record<Measure, number>; // 0-10 each (reports made before them have none)
  joinedAt?: string; // when the teacher joined the Meet (ISO), from the extension's first audio piece
  review?: Review;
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
export const scrub = (t: string) => t.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[removed]').replace(/\d[\d\-\s().]{5,}\d/g, (m) => (m.replace(/\D/g, '').length >= 7 ? '[removed]' : m));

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
    strengths: { type: 'array', items: { type: 'string' } },
    improve: { type: 'array', items: { type: 'string' } },
    score: { type: 'integer' },
    measures: { type: 'object', properties: Object.fromEntries(Object.keys(MEASURES).map((k) => [k, { type: 'integer' }])), required: Object.keys(MEASURES) },
    flags: {
      type: 'array',
      items: {
        type: 'object',
        properties: { level: { type: 'string', enum: ['critical', 'review', 'monitor'] }, what: { type: 'string' }, quote: { type: 'string' } },
        required: ['level', 'what', 'quote'],
      },
    },
  },
  required: ['summary', 'topics', 'studentQuestions', 'homework', 'engagement', 'strengths', 'improve', 'score', 'measures', 'flags'],
};
const QUIET_MS = 20 * 60e3; // nothing new for 20 minutes: the class is over
const PER_RUN = 1; // one AI call a run keeps the cron inside its time
// Gemini takes 20 MB a request and base64 adds a third. ponytail: a class over about 2.5 hours (12 kbps)
// loses its start; Gemini's Files API if that matters.
const MAX_AUDIO = 14e6;

/** The newest audio pieces that fit in one Gemini request, oldest first. */
export function lastPieces(pieces: Buffer[], max = MAX_AUDIO) {
  let i = pieces.length;
  for (let size = 0; i > 0 && size + pieces[i - 1].length <= max; i--) size += pieces[i - 1].length;
  return pieces.slice(i);
}

/** Transcripts of finished classes without an analysis yet: one Gemini call each. */
export async function analyseTranscripts(now = new Date()) {
  const todo = await prisma.classTranscript.findMany({
    where: { analysedAt: null, updatedAt: { lt: new Date(now.getTime() - QUIET_MS) } },
    orderBy: { updatedAt: 'asc' },
    take: PER_RUN,
  });
  const done: string[] = [];
  // A failed call is retried next run; the audio is deleted once it has been heard.
  for (const tr of todo) {
    const pieces = await prisma.classAudio.findMany({ where: { classId: tr.classId }, orderBy: { startedAt: 'asc' }, select: { startedAt: true, audio: true } });
    const voice = pieces.length ? { audio: lastPieces(pieces.map((p) => p.audio)), joinedAt: pieces[0].startedAt } : undefined;
    if (!(await analyse(tr.classId, tr.teacherId, tr.lines as Line[], now, voice))) continue;
    if (pieces.length) await prisma.classAudio.deleteMany({ where: { classId: tr.classId, startedAt: { lte: pieces[pieces.length - 1].startedAt } } });
    done.push(`${tr.classId}:analysis`);
  }
  return done;
}

/**
 * Asks Gemini for the class summary and the teacher's improvement tips, saves them, and emails the
 * teacher once per class. From the teacher's microphone (voice), else lines: one "Notes" line with
 * notes the teacher pasted (Gemini's Take notes), or Meet captions in older rows. False when the AI
 * didn't answer.
 */
export async function analyse(classId: string, teacherId: string, lines: Line[], now = new Date(), voice?: { audio: Buffer[]; joinedAt: Date }) {
  const audio = voice?.audio ?? [];
  const notes = !voice && lines.some((l) => l.s === 'Notes');
  const text = voice ? '' : lines.map((l) => (notes ? l.t : `${l.s}: ${l.t}`)).join('\n').slice(-40000);
  const source = voice ? 'recording' : notes ? 'notes' : 'captions';
  const settings = await aiSettings();
  // The centre's own instructions (Admin → Class reports → AI settings), after ours.
  const extra = settings.reportPrompt ? ` The centre also asks: ${settings.reportPrompt.slice(0, 1000)}` : '';
  const r = text || voice
    ? await askJson<Omit<Analysis, 'teacherShare'>>(
        `You review a one-to-one online tuition class for an Indian school student from ${voice ? "a recording of the teacher's own microphone (the student is mostly not heard, so judge their part from the teacher's replies; mixed Hindi-English is normal)" : notes ? 'the meeting notes Google Meet wrote' : 'its live captions (speakers are Teacher and Student; captions may have errors and mixed Hindi-English)'}. Be brief, factual and kind. Plain text, no LaTeX.${extra}`,
        `${voice ? 'The recording above is the whole class, in order.' : `${notes ? 'Meeting notes' : 'Captions'}:\n${text}`}\n\nGive: summary (2-3 sentences of what was taught), topics (up to 6), studentQuestions (questions the student asked, up to 6), homework (what was set, or "None mentioned"), engagement (one sentence on how much the student took part), strengths (up to 3 things the teacher did well), improve (2-4 specific, practical things the teacher can do better next class, e.g. check understanding more often, let the student explain, slow down, give an example, set homework; only what this class shows), score (class health 0-100: rapport, the student getting real turns to speak, clear explanation with examples and practice, checking understanding, a clear aim and good pacing; 85+ is a good class), measures (each 0-10: rapport; studentTalk, the student getting real turns to speak; clarity, clear explanation with examples and practice; checking, checking understanding; pacing, a clear aim and good pacing), flags (only problems the ${source} clearly shows, each with level, what in a few words, and quote: the exact words, or "" if none. critical: harsh or unkind words to the child, anything unsafe, or the teacher or family moving classes or payments off AlmaED (private classes, paying the teacher directly). review: the student hardly spoke, no check of understanding, the teacher seemed unprepared or the class ended very early. monitor: smaller things worth watching. An empty list if the class was fine).`,
        SCHEMA,
        audio,
      )
    : null;
  if (!r && (text || voice)) return false;
  const clamp = (n: unknown, max: number) => Math.max(0, Math.min(max, Math.round(Number(n) || 0)));
  const analysis: Analysis | null = r
    ? {
        ...r,
        score: clamp(r.score, 100),
        measures: r.measures && (Object.fromEntries(Object.keys(MEASURES).map((k) => [k, clamp(r.measures![k as Measure], 10)])) as Record<Measure, number>),
        flags: (r.flags ?? []).slice(0, 6),
        teacherShare: notes || voice ? null : teacherShare(lines),
        joinedAt: voice?.joinedAt.toISOString(),
      }
    : null;
  await prisma.classTranscript.update({ where: { classId }, data: { analysis: analysis ?? undefined, analysedAt: now } });
  if (analysis) {
    await emailTeacher(classId, teacherId, analysis);
    if (band(analysis) === 'Critical') await emailCriticalClass(classId, analysis);
    await emailFamilySummary(classId, analysis);
    await afterClassReport(classId, teacherId, analysis, settings);
  }
  return true;
}

// The teacher's class report, once per class (class_alerts_sent, kind "report").
async function emailTeacher(classId: string, teacherId: string, a: Analysis) {
  const cls = await prisma.class.findUnique({ where: { id: classId }, select: { scheduledAt: true, batch: { select: { name: true } } } });
  const teacher = await prisma.user.findUnique({ where: { id: teacherId }, select: { name: true, email: true, altEmails: true } });
  if (!cls || !teacher) return;
  const claimed = await prisma.classAlertSent.createMany({ data: [{ classId, kind: 'report', at: cls.scheduledAt }], skipDuplicates: true });
  if (claimed.count !== 1) return;
  const m = classReportTeacher(teacher.name, cls.batch.name, cls.scheduledAt, a, `${(process.env.NEXTAUTH_URL || '').replace(/\/$/, '')}/teacher/classes`);
  await sendEmails([teacher], m.subject, m.html);
}
