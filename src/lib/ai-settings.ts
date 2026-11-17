import { prisma } from '@/lib/prisma';
import type { Analysis } from '@/lib/meet-notes';

// Admin → Class reports → AI settings (like Wise's AI settings): the centre's own instructions for
// the AI class report, naming each class from its report, and sharing the report with the student
// as class notes (which also makes their revision questions). AppSettings, there only while changed.
export const AI_KEYS = { reportPrompt: 'ai.reportPrompt', noAutoTitles: 'ai.noAutoTitles', shareNotes: 'ai.shareNotes' } as const;
export type AiSettings = { reportPrompt: string; autoTitles: boolean; shareNotes: boolean };

export async function aiSettings(): Promise<AiSettings> {
  const rows = new Map((await prisma.appSetting.findMany({ where: { key: { in: Object.values(AI_KEYS) } }, select: { key: true, value: true } })).map((r) => [r.key, r.value]));
  return { reportPrompt: rows.get(AI_KEYS.reportPrompt) ?? '', autoTitles: !rows.has(AI_KEYS.noAutoTitles), shareNotes: rows.has(AI_KEYS.shareNotes) };
}

/** A class's title from its report's topics: "Fractions, Decimals". */
export const classTitle = (topics: string[]) => topics.map((t) => t.trim()).filter(Boolean).slice(0, 2).join(', ').slice(0, 80);

/**
 * After a class report: a class without a topic gets one from the report, and (when admin shares
 * reports with students) a class the teacher wrote no notes for gets the report as its notes. The
 * student sees them under "From your teachers", and revision questions are made from them.
 */
export async function afterClassReport(classId: string, teacherId: string, a: Analysis, s: AiSettings) {
  const title = classTitle(a.topics);
  if (s.autoTitles && title) await prisma.class.updateMany({ where: { id: classId, topic: null }, data: { topic: title } });
  if (s.shareNotes && a.summary) {
    const homework = /^none/i.test(a.homework.trim()) ? null : a.homework.slice(0, 1000);
    await prisma.classNote.createMany({ data: [{ classId, teacherId, covered: `${a.summary.slice(0, 1500)} (AI class notes)`, homework }], skipDuplicates: true });
  }
}
