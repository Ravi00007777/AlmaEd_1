import { prisma } from '@/lib/prisma';
import { formatIstDayLabel, formatIstTime } from '@/lib/ist';
import { freeTeachers } from '@/lib/availability';
import { canDecide, istSlot } from '@/lib/reschedule';
import { adminOnlyStudents, scheduleRules } from '@/lib/reschedule-rules';
import { teacherRestrictions } from '@/lib/teacher-restrictions';
import { decideReschedule, requestReschedule } from '@/lib/reschedule-actions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select, SubmitButton } from '@/components/form';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';

const when = (d: Date) => `${formatIstDayLabel(d)}, ${formatIstTime(d)}`;
const STATUS = { PENDING: ['warning', 'Waiting'], APPROVED: ['success', 'Approved'], DECLINED: ['danger', 'Declined'] } as const;

/** The result of the last request or decision, passed back in ?reschedule=. */
export function RescheduleNotice({ message }: { message?: string }) {
  return message ? <p className="rounded-md border border-line bg-surface-muted px-3 py-2 text-sm text-ink">{message.slice(0, 300)}</p> : null;
}

/** Ask to move one of `classes` (upcoming, theirs); below, their recent requests. */
export async function RescheduleRequestCard({ userId, classes: all }: { userId: string; classes: { id: string; scheduledAt: Date; batchName: string }[] }) {
  const { noticeHours } = await scheduleRules();
  // Only classes still far enough ahead to move; a closer one would just be refused.
  const classes = all.filter((c) => c.scheduledAt.getTime() >= Date.now() + noticeHours * 3600e3);
  const mine = await prisma.rescheduleRequest.findMany({
    where: { requestedById: userId },
    select: { id: true, status: true, newAt: true, class: { select: { batch: { select: { name: true } } } } },
    orderBy: { createdAt: 'desc' },
    take: 5,
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle>Move a class</CardTitle>
        <CardDescription>
          Ask at least {noticeHours} hour{noticeHours === 1 ? '' : 's'} before the class. It moves once approved, and everyone in the batch is emailed.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {classes.length === 0 ? (
          <p className="text-sm text-ink-muted">
            No classes at least {noticeHours} hour{noticeHours === 1 ? '' : 's'} away to move.
          </p>
        ) : (
          <form action={requestReschedule} className="flex flex-wrap items-end gap-3 text-sm">
            <label className="flex flex-col gap-1">
              Class
              <Select name="classId" required>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.batchName} · {when(c.scheduledAt)}
                  </option>
                ))}
              </Select>
            </label>
            <label className="flex flex-col gap-1">
              New time (IST)
              <Input type="datetime-local" name="newAt" required />
            </label>
            <label className="flex min-w-48 flex-1 flex-col gap-1">
              Reason (optional)
              <Input name="reason" maxLength={300} />
            </label>
            <SubmitButton>Send request</SubmitButton>
          </form>
        )}
        {mine.length > 0 && (
          <ul className="flex flex-col divide-y divide-line border-t border-line text-sm">
            {mine.map((r) => {
              const [variant, label] = STATUS[r.status as keyof typeof STATUS] ?? STATUS.PENDING;
              return (
                <li key={r.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-ink-muted">
                    {r.class.batch.name} → <span className="text-ink">{when(r.newAt)}</span>
                  </span>
                  <Badge variant={variant}>{label}</Badge>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Pending requests `where` allows, each with Approve / Decline for a `viewer` who may decide it
 * (canDecide), else "Waiting for admin". Flags a time outside the teacher's free hours.
 */
export async function RescheduleApprovals({
  where,
  viewer,
  empty,
  title,
}: {
  where: { batchTeacherId?: string; studentId?: string; requestedByRole?: 'STUDENT' | 'TEACHER' };
  viewer: { role: string; id: string };
  empty?: string;
  title?: string; // in its own card, shown only when there are requests
}) {
  const requests = await prisma.rescheduleRequest.findMany({
    where: {
      status: 'PENDING',
      class: { batch: { ...(where.batchTeacherId && { teacherId: where.batchTeacherId }), ...(where.studentId && { students: { some: { studentId: where.studentId } } }) } },
      ...(where.requestedByRole && { requestedBy: { role: where.requestedByRole } }),
    },
    select: {
      id: true,
      newAt: true,
      reason: true,
      requestedBy: { select: { name: true, role: true } },
      class: { select: { scheduledAt: true, batch: { select: { name: true, teacherId: true, teacher: { select: { name: true } }, students: { select: { studentId: true } } } } } },
    },
    orderBy: { createdAt: 'asc' },
  });
  if (requests.length === 0) return empty ? <p className="text-sm text-ink-muted">{empty}</p> : null;
  const rules = { adminOnly: await adminOnlyStudents(), noScheduling: (await teacherRestrictions()).scheduling };
  const may = (r: (typeof requests)[number]) =>
    canDecide(viewer, { requestedByRole: r.requestedBy.role, teacherId: r.class.batch.teacherId, studentIds: r.class.batch.students.map((s) => s.studentId) }, rules);
  const windows = await prisma.teacherAvailability.findMany({ where: { teacherId: { in: requests.map((r) => r.class.batch.teacherId) } } });

  const list = (
    <ul className="flex flex-col divide-y divide-line text-sm">
      {requests.map((r) => {
        const teacherId = r.class.batch.teacherId;
        const { weekday, time } = istSlot(r.newAt);
        const outside = windows.some((w) => w.teacherId === teacherId) && !freeTeachers(windows, [], weekday, time, 60).has(teacherId);
        return (
          <li key={r.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-0.5">
              <span className="font-medium text-ink">
                {r.class.batch.name} <span className="font-normal text-ink-subtle">with {r.class.batch.teacher.name}</span>
              </span>
              <span className="text-ink-muted">
                {when(r.class.scheduledAt)} → <span className="font-medium text-ink">{when(r.newAt)}</span>
                {outside && <span className="ml-2 text-warning">Outside the teacher’s free hours</span>}
              </span>
              <span className="text-xs text-ink-subtle">
                Asked by {r.requestedBy.name} ({r.requestedBy.role.toLowerCase()}){r.reason && ` · “${r.reason}”`}
              </span>
            </div>
            {may(r) ? (
              <form action={decideReschedule} className="flex gap-2">
                <input type="hidden" name="id" value={r.id} />
                <button type="submit" name="decision" value="approve" className={buttonVariants({ variant: 'primary', size: 'sm' })}>
                  {viewer.role === 'ADMIN' ? 'Approve' : 'Accept'}
                </button>
                <button type="submit" name="decision" value="decline" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                  Decline
                </button>
              </form>
            ) : (
              <Badge variant="neutral">Waiting for admin</Badge>
            )}
          </li>
        );
      })}
    </ul>
  );
  if (!title) return list;
  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>Accepting moves the class and emails everyone.</CardDescription>
      </CardHeader>
      <CardContent>{list}</CardContent>
    </Card>
  );
}
