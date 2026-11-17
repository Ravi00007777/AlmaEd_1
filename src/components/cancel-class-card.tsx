import { prisma } from '@/lib/prisma';
import { cancelOwnClass } from '@/lib/cancel-class-action';
import { scheduleRules } from '@/lib/reschedule-rules';
import { formatIstDayLabel, formatIstTime } from '@/lib/ist';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select, SubmitButton } from '@/components/form';

/**
 * Cancel an upcoming class of the student's own 1:1 batches (group classes go through admin), when
 * admin allows it. With late cancellation on, classes inside the notice can be cancelled too, and
 * use a class credit.
 */
export async function CancelClassCard({ studentId }: { studentId: string }) {
  const { studentCancel, noticeHours, lateCancelCharge } = await scheduleRules();
  if (!studentCancel) return null;
  const classes = await prisma.class.findMany({
    where: {
      status: 'SCHEDULED',
      scheduledAt: { gte: new Date(Date.now() + (lateCancelCharge ? 0 : noticeHours) * 3600e3), lt: new Date(Date.now() + 14 * 864e5) },
      batch: { archivedAt: null, students: { some: { studentId }, every: { studentId } } },
    },
    select: { id: true, scheduledAt: true, batch: { select: { name: true } } },
    orderBy: { scheduledAt: 'asc' },
  });
  if (classes.length === 0) return null;
  return (
    <Card className="mt-4">
      <CardHeader>
        <CardTitle>Cancel a class</CardTitle>
        <CardDescription>
          Can’t make it? Cancel at least {noticeHours} hour{noticeHours === 1 ? '' : 's'} before.
          {lateCancelCharge && ' Cancelling later than that is allowed but uses one class credit.'} Your teacher and the AlmaEd team are told. To change
          the time instead, ask to move it.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={cancelOwnClass} className="flex flex-wrap items-end gap-3 text-sm">
          <Select name="classId" required>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.batch.name} · {formatIstDayLabel(c.scheduledAt)}, {formatIstTime(c.scheduledAt)}
              </option>
            ))}
          </Select>
          <Input name="reason" maxLength={300} placeholder="Reason (optional)" className="min-w-40 flex-1" />
          <SubmitButton>Cancel class</SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}
