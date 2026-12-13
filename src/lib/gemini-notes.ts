import { prisma } from '@/lib/prisma';
import { MAIN } from '@/lib/calendar-plan';
import { CLASS_MINUTES } from '@/lib/class-status';
import { GeminiNotesError, geminiNotesDoc } from '@/lib/google-calendar';
import { analyse, scrub } from '@/lib/meet-notes';

// Every class's AI report with nobody doing anything: the classes' Meets are the admin's own Google
// Calendar events, so with Gemini's Take notes on, Meet attaches a "Notes by Gemini" document to each
// class's event after it ends. Each hour this reads it for classes that ended in the last 2 days and
// have no report yet, and runs the same report as notes a teacher pastes (meet-notes.ts analyse).
// Notes come a few minutes to an hour after the class; a class without them is looked for again
// each hour until the 2 days are up.
export const PROBLEM_KEY = 'geminiNotesProblem';
const LOOK_BACK_MS = 48 * 3600e3;
const PER_RUN = 15;

type DocNode = {
  paragraph?: { elements?: { textRun?: { content?: string } }[] };
  table?: { tableRows?: { tableCells?: { content?: DocNode[] }[] }[] };
};

/** The plain text of a Google Docs API document (its first tab): paragraphs, and table cells in order. */
export function docText(doc: unknown): string {
  const walk = (nodes: DocNode[] = []): string =>
    nodes
      .map((n) =>
        n.paragraph
          ? (n.paragraph.elements ?? []).map((e) => e.textRun?.content ?? '').join('')
          : n.table
            ? (n.table.tableRows ?? []).flatMap((r) => (r.tableCells ?? []).map((c) => walk(c.content))).join('\n')
            : '',
      )
      .join('');
  return walk((doc as { body?: { content?: DocNode[] } })?.body?.content).replace(/\n{3,}/g, '\n\n').trim();
}

/** Cron, hourly: reports from the Gemini notes of classes that ended in the last 2 days. Returns what it did. */
export async function collectGeminiNotes(now = new Date()) {
  const classes = await prisma.class.findMany({
    where: {
      status: { in: ['SCHEDULED', 'COMPLETED'] },
      scheduledAt: { gte: new Date(now.getTime() - LOOK_BACK_MS), lte: new Date(now.getTime() - (CLASS_MINUTES + 5) * 60e3) },
      batch: { archivedAt: null, platform: { not: 'zoom' } },
    },
    select: { id: true, takenById: true, batch: { select: { teacherId: true } } },
    orderBy: { scheduledAt: 'desc' },
  });
  const reported = new Set((await prisma.classTranscript.findMany({ where: { classId: { in: classes.map((c) => c.id) } }, select: { classId: true } })).map((t) => t.classId));
  const todo = classes.filter((c) => !reported.has(c.id)).slice(0, PER_RUN);
  if (!todo.length) return [];
  const events = new Map(
    (await prisma.calendarEvent.findMany({ where: { classId: { in: todo.map((c) => c.id) }, calendarId: MAIN }, select: { classId: true, userId: true, eventId: true } })).map((r) => [r.classId, r]),
  );
  const done: string[] = [];
  for (const c of todo) {
    const ev = events.get(c.id);
    if (!ev) continue;
    let doc: unknown;
    try {
      doc = await geminiNotesDoc(ev.userId, ev.eventId);
    } catch (err) {
      // Every class would fail the same way: say so once (Class reports shows it) and stop.
      if (err instanceof GeminiNotesError) {
        await prisma.appSetting.upsert({ where: { key: PROBLEM_KEY }, create: { key: PROBLEM_KEY, value: err.message }, update: { value: err.message } });
        return done;
      }
      console.error('[gemini-notes]', c.id, err);
      continue;
    }
    const text = scrub(docText(doc).slice(0, 20000));
    if (text.length < 100) continue; // no notes yet, or nothing in them
    const teacherId = c.takenById ?? c.batch.teacherId;
    const lines = [{ s: 'Notes', t: text }];
    await prisma.classTranscript.upsert({ where: { classId: c.id }, create: { classId: c.id, teacherId, lines }, update: { lines, teacherId, analysedAt: null } });
    // A busy AI leaves it unanalysed; the transcript cron (analyseTranscripts) tries again.
    await analyse(c.id, teacherId, lines, now);
    done.push(`${c.id}:gemini-notes`);
  }
  await prisma.appSetting.deleteMany({ where: { key: PROBLEM_KEY } });
  return done;
}
