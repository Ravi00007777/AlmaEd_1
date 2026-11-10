import { prisma } from '@/lib/prisma';
import { formatIstDayLabel } from '@/lib/ist';
import { Card, CardContent } from '@/components/ui/card';

/** The teacher's latest notes for the student's batches: covered, homework, a note for the family. */
export async function ClassNotesCard({ batchIds }: { batchIds: string[] }) {
  const notes = await prisma.classNote.findMany({
    where: { class: { batchId: { in: batchIds } } },
    select: { classId: true, covered: true, homework: true, familyNote: true, teacher: { select: { name: true } }, class: { select: { scheduledAt: true, batch: { select: { name: true } } } } },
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
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
