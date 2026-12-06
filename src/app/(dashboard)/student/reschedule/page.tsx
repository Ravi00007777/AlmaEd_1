import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { RescheduleApprovals, RescheduleNotice, RescheduleRequestCard } from '@/components/reschedule';
import { CancelClassCard } from '@/components/cancel-class-card';
import { ExtraClassCard } from '@/components/extra-class';
import { scheduleRules } from '@/lib/reschedule-rules';

// Student → Reschedule: everything about changing class times in one place. Move a class (admin
// approves), cancel one, ask for an extra class, and see the teacher's requests to move one.
export default async function StudentReschedulePage({ searchParams }: { searchParams: { reschedule?: string } }) {
  const session = await auth();
  const studentId = session!.user.id;
  const now = new Date();
  const { daysAhead } = await scheduleRules();
  const classes = await prisma.class.findMany({
    where: {
      batch: { archivedAt: null, students: { some: { studentId } } },
      status: 'SCHEDULED',
      scheduledAt: { gt: now, lte: new Date(now.getTime() + daysAhead * 864e5) },
    },
    select: { id: true, scheduledAt: true, batch: { select: { name: true } } },
    orderBy: { scheduledAt: 'asc' },
  });
  const inBatch = await prisma.batchStudent.count({ where: { studentId, batch: { archivedAt: null } } });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Reschedule" description="Move, cancel or add a class. Times are in IST." />
      <RescheduleNotice message={searchParams.reschedule} />
      {inBatch === 0 ? (
        <Card>
          <CardContent className="py-5 text-sm text-ink-muted">You’re not in a batch yet. Your admin will add you soon.</CardContent>
        </Card>
      ) : (
        <>
          {/* The teacher's requests to move a class: renders nothing when there are none. */}
          <RescheduleApprovals where={{ studentId, requestedByRole: 'TEACHER' }} viewer={{ role: 'STUDENT', id: studentId }} title="Your teacher asks to move a class" />
          <RescheduleRequestCard userId={studentId} classes={classes.map((c) => ({ id: c.id, scheduledAt: c.scheduledAt, batchName: c.batch.name }))} />
          <CancelClassCard studentId={studentId} />
          <ExtraClassCard studentId={studentId} />
        </>
      )}
    </div>
  );
}
