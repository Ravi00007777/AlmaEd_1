import { prisma } from '@/lib/prisma';
import { askJson } from '@/lib/ai-json';
import { monthLabel, monthRange } from '@/lib/monthly-report';
import { reportFacts } from '@/lib/monthly-report-data';
import { creditHistory } from '@/lib/credits';

const SCHEMA = { type: 'object', properties: { report: { type: 'string' } }, required: ['report'] };

/** A student's month drafted by AI from attendance, class notes, quiz and homework marks (no auth: callers check). */
export async function aiReportText(studentId: string, month: string): Promise<{ text?: string; error?: string }> {
  if (!/^\d{4}-\d{2}$/.test(month)) return { error: 'Pick a month.' };
  const student = await prisma.user.findFirst({ where: { id: studentId, role: 'STUDENT' }, select: { name: true, batchMemberships: { select: { batchId: true } } } });
  if (!student) return { error: 'Student not found.' };
  const [start, end] = monthRange(month);
  const batchIds = student.batchMemberships.map((m) => m.batchId);
  const [facts, notes, quizzes, homework, classReports, credits] = await Promise.all([
    reportFacts([studentId], month).then((m) => m.get(studentId)!),
    prisma.classNote.findMany({ where: { class: { batchId: { in: batchIds }, scheduledAt: { gte: start, lt: end } } }, select: { covered: true, homework: true }, take: 15 }),
    prisma.quizAttempt.findMany({ where: { studentId, createdAt: { gte: start, lt: end } }, select: { score: true, total: true, quiz: { select: { title: true } } } }),
    prisma.homeworkSubmission.findMany({ where: { studentId, markedAt: { gte: start, lt: end } }, select: { marks: true, maxMarks: true, comment: true, resource: { select: { title: true } } } }),
    // The AI class reports (Meet notes or Gemini notes) of the month's classes.
    prisma.class
      .findMany({ where: { batchId: { in: batchIds }, scheduledAt: { gte: start, lt: end } }, select: { id: true }, orderBy: { scheduledAt: 'asc' } })
      .then((cs) => prisma.classTranscript.findMany({ where: { classId: { in: cs.map((c) => c.id) }, analysedAt: { not: null } }, select: { analysis: true }, take: 12 })),
    creditHistory(studentId),
  ]);
  // Prepaid classes: credits used in the month and what's left now (only for students with a pack).
  const usedInMonth = credits.filter((r) => r.at >= start && r.at < end && r.change < 0).reduce((n, r) => n - r.change, 0);
  // The child's first name, if Gemini's notes used it, goes out as STUDENT like everything else here.
  const first = student.name.trim().split(/\s+/)[0] ?? student.name;
  const unname = (t: string) => t.replace(new RegExp(`\\b${first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi'), 'STUDENT');
  const reportLines = classReports.flatMap((t) => {
    const a = t.analysis as { summary?: string; engagement?: string } | null;
    return a?.summary ? [unname(`- ${a.summary.slice(0, 300)}${a.engagement ? ` (${a.engagement.slice(0, 150)})` : ''}`)] : [];
  });

  // No names or contact details go to the AI: "STUDENT" is swapped for the first name afterwards.
  const facts_ = [
    `Month: ${monthLabel(month)}`,
    `Live classes: ${facts.classesHeld} held; attendance marked for ${facts.marked}, attended ${facts.attended}.`,
    facts.topics.length ? `Topics: ${facts.topics.join('; ')}` : '',
    notes.length ? `Teacher's notes on what was covered:\n${notes.flatMap((n) => (n.covered ? [`- ${n.covered.slice(0, 200)}`] : [])).join('\n')}` : '',
    credits.length ? `Prepaid classes: ${usedInMonth} credit${usedInMonth === 1 ? '' : 's'} used this month, ${Math.max(credits[0].left, 0)} left now.` : '',
    reportLines.length ? `Class summaries (AI, from the class notes):\n${reportLines.join('\n')}` : '',
    quizzes.length ? `Quizzes: ${quizzes.map((q) => `${q.quiz.title} ${q.score}/${q.total}`).join('; ')}` : '',
    homework.length ? `Homework marked: ${homework.map((h) => `${h.resource.title} ${h.marks}/${h.maxMarks}${h.comment ? ` (teacher: ${h.comment.slice(0, 120)})` : ''}`).join('; ')}` : '',
    `AI class practice: ${facts.puzzlesSolved} game rounds solved, ${facts.roomsDone} Big Day rooms, ${facts.doubtsAsked} doubts asked.`,
    facts.slips.length ? `Common mistakes in practice: ${facts.slips.slice(0, 3).join('; ')}` : '',
  ].filter(Boolean).join('\n');

  const r = await askJson<{ report: string }>(
    'You write a short monthly progress report to an Indian family from their child\'s coaching centre, AlmaED. Warm, specific and honest; 3 short paragraphs: what was covered and how the child did, strengths, one or two things to work on with a practical tip. Refer to the child as STUDENT. Use only the facts given; never invent marks, topics or events. Plain text, no headings or lists.',
    facts_,
    SCHEMA,
  );
  if (!r?.report?.trim()) return { error: 'The AI didn’t answer. Try again in a minute.' };
  return { text: r.report.trim().replace(/\bSTUDENT\b/g, first).slice(0, 5000) };
}
