import { prisma } from '@/lib/prisma';

/** "Maths, physics ,Maths" -> ["Maths", "Physics"]: trimmed, first letter capital, no repeats, at most 10. */
export function parseSubjects(text: string) {
  const out = new Map<string, string>();
  for (const raw of text.split(/[,\n]/)) {
    const s = raw.trim().replace(/\s+/g, ' ').slice(0, 40);
    if (s && !out.has(s.toLowerCase())) out.set(s.toLowerCase(), s[0].toUpperCase() + s.slice(1));
  }
  return [...out.values()].slice(0, 10);
}

/** Each teacher's subjects. The table is additive SQL, so a missing one counts as none. */
export async function subjectsByTeacher() {
  const rows = await prisma.teacherSubject.findMany({ orderBy: { subject: 'asc' } }).catch(() => []);
  const map = new Map<string, string[]>();
  for (const r of rows) map.set(r.teacherId, [...(map.get(r.teacherId) ?? []), r.subject]);
  return map;
}
