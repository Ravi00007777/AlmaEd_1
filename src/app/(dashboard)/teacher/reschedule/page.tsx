import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { RescheduleApprovals, RescheduleNotice, RescheduleRequestCard } from '@/components/reschedule';
import { scheduleRules } from '@/lib/reschedule-rules';
import { teacherRestrictions } from '@/lib/teacher-restrictions';

// Teacher → Reschedule: ask admin to move one of their classes (admin approves in Admin →
// Reschedules), see what happened to earlier requests, and see their students' requests waiting for admin.
export default async function TeacherReschedulePage({ searchParams }: { searchParams: { reschedule?: string } }) {
  const session = await auth();
  const teacherId = session!.user.id;
  const now = new Date();
  const [{ daysAhead }, restrictions] = await Promise.all([scheduleRules(), teacherRestrictions()]);
  const classes = await prisma.class.findMany({
    where: { batch: { teacherId, archivedAt: null }, status: 'SCHEDULED', scheduledAt: { gt: now, lte: new Date(now.getTime() + daysAhead * 864e5) } },
    select: { id: true, scheduledAt: true, batch: { select: { name: true } } },
    orderBy: { scheduledAt: 'asc' },
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Reschedule" description="Ask admin to move a class, and see your students’ requests. Times are in IST." />
      <RescheduleNotice message={searchParams.reschedule} />
      {restrictions.scheduling ? (
        <Card>
          <CardContent className="py-5 text-sm text-ink-muted">Class times are changed by admin. Please ask them.</CardContent>
        </Card>
      ) : (
        <RescheduleRequestCard userId={teacherId} classes={classes.map((c) => ({ id: c.id, scheduledAt: c.scheduledAt, batchName: c.batch.name }))} />
      )}
      <Card>
        <CardHeader>
          <CardTitle>Your students’ requests to move a class</CardTitle>
          <CardDescription>Admin approves or declines these; if a class moves, everyone in the batch is emailed.</CardDescription>
        </CardHeader>
        <CardContent>
          <RescheduleApprovals where={{ batchTeacherId: teacherId, requestedByRole: 'STUDENT' }} viewer={{ role: 'TEACHER', id: teacherId }} empty="No requests waiting." />
        </CardContent>
      </Card>
    </div>
  );
}
