import { prisma } from '@/lib/prisma';
import { teacherSlots } from '@/lib/teacher-slots';
import { decideExtraClass, requestExtraClass } from '@/lib/extra-class-actions';
import { formatIstDayLabel, formatIstTime } from '@/lib/ist';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select, SubmitButton } from '@/components/form';
import { buttonVariants } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

const when = (d: Date) => `${formatIstDayLabel(d)}, ${formatIstTime(d)}`;

/** Student: ask for an extra class in a 1:1 batch at one of the teacher's free times; their recent requests. */
export async function ExtraClassCard({ studentId }: { studentId: string }) {
  const batches = await prisma.batch.findMany({
    where: { archivedAt: null, students: { some: { studentId }, every: { studentId } } },
    select: { id: true, name: true, teacherId: true },
  });
  if (batches.length === 0) return null;
  const [slots, mine] = await Promise.all([
    Promise.all(batches.map(async (b) => ({ ...b, slots: (await teacherSlots(b.teacherId)).slice(0, 40) }))),
    prisma.classBooking.findMany({ where: { studentId, createdAt: { gte: new Date(Date.now() - 30 * 864e5) } }, select: { id: true, at: true, status: true, batch: { select: { name: true } } }, orderBy: { createdAt: 'desc' }, take: 5 }),
  ]);
  const open = slots.filter((b) => b.slots.length);
  return (
    <Card className="mt-4">
      <CardHeader>
        <CardTitle>Book an extra class</CardTitle>
        <CardDescription>Pick one of your teacher’s free times (IST). Your teacher confirms it, then it’s on your schedule.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {open.length === 0 ? (
          <p className="text-sm text-ink-muted">Your teacher has no free times in the next two weeks.</p>
        ) : (
          open.map((b) => (
            <form key={b.id} action={requestExtraClass} className="flex flex-wrap items-end gap-3 text-sm">
              <input type="hidden" name="batchId" value={b.id} />
              <label className="flex flex-col gap-1">
                {b.name}
                <Select name="at" required>
                  {b.slots.map((s) => (
                    <option key={s.toISOString()} value={s.toISOString()}>
                      {when(s)}
                    </option>
                  ))}
                </Select>
              </label>
              <Input name="note" maxLength={300} placeholder="What to cover (optional)" className="min-w-40 flex-1" />
              <SubmitButton>Request</SubmitButton>
            </form>
          ))
        )}
        {mine.length > 0 && (
          <ul className="flex flex-col gap-1 border-t border-line pt-3 text-sm">
            {mine.map((m) => (
              <li key={m.id} className="flex items-center gap-2">
                <span className="text-ink">
                  {m.batch.name} · {when(m.at)}
                </span>
                <Badge variant={m.status === 'APPROVED' ? 'success' : m.status === 'DECLINED' ? 'danger' : 'warning'}>{m.status.toLowerCase()}</Badge>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

/** Teacher (their batches) or admin (all): pending extra-class requests to approve or decline. */
export async function ExtraClassApprovals({ teacherId }: { teacherId?: string }) {
  const requests = await prisma.classBooking.findMany({
    where: { status: 'PENDING', at: { gt: new Date() }, ...(teacherId && { batch: { teacherId } }) },
    select: { id: true, at: true, note: true, student: { select: { name: true } }, batch: { select: { name: true, teacher: { select: { name: true } } } } },
    orderBy: { at: 'asc' },
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle>Extra class requests</CardTitle>
        <CardDescription>Approving adds a one-off class to the batch at that time; the student is emailed either way.</CardDescription>
      </CardHeader>
      <CardContent>
        {requests.length === 0 ? (
          <p className="text-sm text-ink-muted">No requests waiting.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line text-sm">
            {requests.map((r) => (
              <li key={r.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="flex flex-col gap-0.5">
                  <span className="font-medium text-ink">
                    {r.batch.name} <span className="font-normal text-ink-subtle">with {r.batch.teacher.name}</span>
                  </span>
                  <span className="text-ink-muted">{when(r.at)}</span>
                  <span className="text-xs text-ink-subtle">
                    Asked by {r.student.name}
                    {r.note && ` · “${r.note}”`}
                  </span>
                </span>
                <form action={decideExtraClass} className="flex gap-2">
                  <input type="hidden" name="id" value={r.id} />
                  <button type="submit" name="decision" value="approve" className={buttonVariants({ variant: 'primary', size: 'sm' })}>
                    Approve
                  </button>
                  <button type="submit" name="decision" value="decline" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                    Decline
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
