import { prisma } from '@/lib/prisma';
import { formatIstDayLabel } from '@/lib/ist';
import { Card, CardContent } from '@/components/ui/card';
import type { Card as RevisionCard } from '@/lib/revision-cards';

/** The teacher's latest notes for the student's batches: covered, homework, a note for the family. */
export async function ClassNotesCard({ batchIds }: { batchIds: string[] }) {
  const notes = await prisma.classNote.findMany({
    where: { class: { batchId: { in: batchIds } } },
    select: { classId: true, covered: true, homework: true, familyNote: true, teacher: { select: { name: true } }, class: { select: { scheduledAt: true, batch: { select: { name: true } }, revision: { select: { cards: true } } } } },
    orderBy: { class: { scheduledAt: 'desc' } },
    take: 5,
  });
  if (notes.length === 0) return null;
  const line = (label: string, text: string | null) =>
    text && (
      <p>
        <span className="text-ink-subtle">{label}: </span>
        <span className="whitespace-pre-line text-ink">{text}</span>
      </p>
    );
  return (
    <Card className="mt-4">
      <CardContent className="flex flex-col gap-3">
        <p className="text-sm font-semibold text-ink">From your teachers</p>
        <ul className="flex flex-col divide-y divide-line border-t border-line">
          {notes.map((n) => (
            <li key={n.classId} className="flex flex-col gap-1 py-3 text-sm">
              <p className="text-xs text-ink-subtle">
                {n.class.batch.name} · {formatIstDayLabel(n.class.scheduledAt)} · {n.teacher.name}
              </p>
              {line('Covered', n.covered)}
              {line('Homework', n.homework)}
              {line('Note for the family', n.familyNote)}
              {n.class.revision && (
                <details className="mt-1">
                  <summary className="cursor-pointer text-xs font-medium text-primary-600">Revise: {(n.class.revision.cards as unknown as RevisionCard[]).length} quick questions</summary>
                  <ol className="mt-2 flex list-decimal flex-col gap-2 pl-5">
                    {(n.class.revision.cards as unknown as RevisionCard[]).map((c, i) => (
                      <li key={i}>
                        <details>
                          <summary className="cursor-pointer text-ink">{c.q}</summary>
                          <p className="mt-1 text-ink-muted">{c.a}</p>
                        </details>
                      </li>
                    ))}
                  </ol>
                  <p className="mt-1 text-[11px] text-ink-subtle">Made by AI from your teacher’s notes.</p>
                </details>
              )}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
