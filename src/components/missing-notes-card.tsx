import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { CLASS_MINUTES } from '@/lib/class-status';
import { formatIstDayLabel, formatIstTime } from '@/lib/ist';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const DAYS = 7; // the teacher's Classes page lists the last 7 days to write notes for

/** Ended classes of the last week with no class notes: all teachers', or one teacher's. */
// workspace: one admin dashboard's classes (lib/workspace.ts); a teacher's are theirs wherever.
export const missingNotesWhere = (teacherId?: string, now = Date.now(), workspace?: string): Prisma.ClassWhereInput => ({
  note: null,
  batch: { archivedAt: null, ...(workspace && { workspace }) },
  scheduledAt: { gte: new Date(now - DAYS * 864e5), lte: new Date(now - CLASS_MINUTES * 60e3) },
  status: { in: ['SCHEDULED', 'COMPLETED'] },
  ...(teacherId ? { OR: [{ takenById: teacherId }, { takenById: null, batch: { teacherId } }] } : {}),
});

/** Those classes: all teachers' for admin, or one teacher's. */
export async function MissingNotesCard({ teacherId, workspace }: { teacherId?: string; workspace?: string }) {
  const classes = await prisma.class.findMany({
    where: missingNotesWhere(teacherId, Date.now(), workspace),
    select: { id: true, batchId: true, scheduledAt: true, takenBy: { select: { name: true } }, batch: { select: { name: true, teacher: { select: { name: true } } } } },
    orderBy: { scheduledAt: 'desc' },
  });
  if (classes.length === 0) return null;

  if (teacherId)
    return (
      <p className="rounded-md border border-warning-line bg-warning-soft px-3 py-2 text-sm text-ink">
        {classes.length} class{classes.length === 1 ? '' : 'es'} from the last {DAYS} days {classes.length === 1 ? 'has' : 'have'} no notes yet. Add what you covered and the homework on the{' '}
        <Link href="/teacher/classes?tab=attendance" className="font-medium text-primary-600 hover:underline">
          Attendance and notes
        </Link>{' '}
        tab.
      </p>
    );

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          Classes without notes <span className="font-normal text-ink-subtle">({classes.length})</span>
        </CardTitle>
        <CardDescription>Ended in the last {DAYS} days, and the teacher hasn’t written what was covered or the homework.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col divide-y divide-line text-sm">
          {classes.slice(0, 20).map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 py-2">
              <span>
                <Link href={`/admin/batches/${c.batchId}`} className="font-medium text-ink hover:text-primary-600">
                  {c.batch.name}
                </Link>{' '}
                <span className="text-ink-muted">
                  · {formatIstDayLabel(c.scheduledAt)}, {formatIstTime(c.scheduledAt)}
                </span>
              </span>
              <span className="text-xs text-ink-subtle">{(c.takenBy ?? c.batch.teacher).name}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
