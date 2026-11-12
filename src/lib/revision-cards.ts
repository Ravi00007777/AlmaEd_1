import { prisma } from '@/lib/prisma';
import { askJson } from '@/lib/ai-json';

export type Card = { q: string; a: string };
const SCHEMA = {
  type: 'object',
  properties: { cards: { type: 'array', items: { type: 'object', properties: { q: { type: 'string' }, a: { type: 'string' } }, required: ['q', 'a'] } } },
  required: ['cards'],
};
const PER_RUN = 1; // one AI call a run keeps the cron inside cron-job.org's 30 s; it runs every 5 minutes

/** Classes of the last 2 days whose "covered" notes have no cards yet (or changed): make 3-5 each. */
export async function makeRevisionCards() {
  const notes = await prisma.classNote.findMany({
    where: { covered: { not: null }, updatedAt: { gte: new Date(Date.now() - 2 * 864e5) } },
    select: { classId: true, covered: true, homework: true, class: { select: { revision: { select: { fromText: true } } } } },
    orderBy: { updatedAt: 'desc' },
  });
  const todo = notes.filter((n) => n.covered!.trim().length >= 10 && n.class.revision?.fromText !== n.covered).slice(0, PER_RUN);
  const made: string[] = [];
  for (const n of todo) {
    const r = await askJson<{ cards: Card[] }>(
      'You make short revision flashcards for Indian school students from a teacher\'s class notes. Each card is one clear question and a short answer (one or two sentences). Stick to what the notes cover. Plain text, no LaTeX.',
      `What the class covered:\n${n.covered!.slice(0, 1500)}\n${n.homework ? `Homework set:\n${n.homework.slice(0, 500)}\n` : ''}Make 3 to 5 cards.`,
      SCHEMA,
    );
    const cards = r?.cards?.filter((c) => c.q?.trim() && c.a?.trim()).slice(0, 5).map((c) => ({ q: c.q.trim().slice(0, 300), a: c.a.trim().slice(0, 500) }));
    if (!cards?.length) continue;
    await prisma.revisionCards.upsert({
      where: { classId: n.classId },
      create: { classId: n.classId, cards, fromText: n.covered! },
      update: { cards, fromText: n.covered!, createdAt: new Date() },
    });
    made.push(`${n.classId}:cards`);
  }
  return made;
}
