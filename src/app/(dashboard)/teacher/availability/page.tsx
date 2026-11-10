import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { WEEKDAYS } from '@/lib/availability';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select, SubmitButton } from '@/components/form';
import { buttonVariants } from '@/components/ui/button';
import { addAvailability, addLeave, removeAvailability, removeLeave } from './actions';
import { istYmd } from '@/lib/ist';

// The teacher marks the hours they can take classes each week; admin uses them to staff new batches.
export default async function TeacherAvailabilityPage() {
  const session = await auth();
  const [windows, leaves] = await Promise.all([
    prisma.teacherAvailability.findMany({ where: { teacherId: session!.user.id }, orderBy: [{ weekday: 'asc' }, { start: 'asc' }] }),
    prisma.teacherLeave.findMany({ where: { teacherId: session!.user.id, to: { gte: istYmd(new Date()) } }, orderBy: { from: 'asc' } }),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Availability" description="The hours you can take classes each week, in IST. Admin sees these when planning new batches." />

      <Card>
        <CardHeader>
          <CardTitle>Add free hours</CardTitle>
          <CardDescription>For different hours on different days, add one row per day.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={addAvailability} className="flex flex-wrap items-end gap-3 text-sm">
            <label className="flex flex-col gap-1">
              Day
              <Select name="weekday" defaultValue="1">
                {WEEKDAYS.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </Select>
            </label>
            <label className="flex flex-col gap-1">
              From
              <Input type="time" name="start" required defaultValue="16:00" />
            </label>
            <label className="flex flex-col gap-1">
              To
              <Input type="time" name="end" required defaultValue="20:00" />
            </label>
            <SubmitButton>Add</SubmitButton>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Your week</CardTitle>
        </CardHeader>
        <CardContent>
          {windows.length === 0 ? (
            <p className="text-sm text-ink-muted">No hours added yet.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {windows.map((w) => (
                <li key={w.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span>
                    <span className="font-medium text-ink">{WEEKDAYS[w.weekday]}</span>{' '}
                    <span className="tabular-nums text-ink-muted">
                      {w.start} – {w.end}
                    </span>
                  </span>
                  <form action={removeAvailability}>
                    <input type="hidden" name="id" value={w.id} />
                    <button type="submit" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                      Remove
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Leave</CardTitle>
          <CardDescription>Days you can’t teach. Admin sees which classes fall on them, and students can’t move a class onto them.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <form action={addLeave} className="flex flex-wrap items-end gap-3 text-sm">
            <label className="flex flex-col gap-1">
              From
              <Input type="date" name="from" required />
            </label>
            <label className="flex flex-col gap-1">
              To (same day if blank)
              <Input type="date" name="to" />
            </label>
            <label className="flex min-w-48 flex-1 flex-col gap-1">
              Note (optional)
              <Input name="note" maxLength={200} />
            </label>
            <SubmitButton>Add leave</SubmitButton>
          </form>
          {leaves.length > 0 && (
            <ul className="flex flex-col divide-y divide-line border-t border-line">
              {leaves.map((l) => (
                <li key={l.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span>
                    <span className="font-medium tabular-nums text-ink">{l.from === l.to ? l.from : `${l.from} to ${l.to}`}</span>
                    {l.note && <span className="text-ink-muted"> · {l.note}</span>}
                  </span>
                  <form action={removeLeave}>
                    <input type="hidden" name="id" value={l.id} />
                    <button type="submit" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                      Remove
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
