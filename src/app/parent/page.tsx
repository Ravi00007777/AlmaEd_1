import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { requireParent } from '@/lib/parent-session';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { buttonVariants } from '@/components/ui/button';
import { CalendarIcon, UsersIcon } from '@/components/ui/icons';
import { formatIstDay, formatIstDayLabel, formatIstTime } from '@/lib/ist';
import { planById, planLabel } from '@/config/pricing';
import { signOutParent } from './actions';

// The parent's home: one child at a time (siblings switch with the tabs). Mentors show by first name
// only: families and mentors don't contact each other directly.
export default async function ParentHome({ searchParams }: { searchParams: { child?: string } }) {
  const parent = await requireParent();
  const children = await prisma.user.findMany({ where: { id: { in: parent.childIds } }, select: { id: true, name: true }, orderBy: { name: 'asc' } });
  const child = children.find((c) => c.id === searchParams.child) ?? children[0];

  const signOut = (
    <form action={signOutParent}>
      <button type="submit" className="text-sm text-ink-subtle hover:text-ink">
        Sign out
      </button>
    </form>
  );
  if (!child) {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex justify-between">
          <h1 className="text-xl font-semibold">Hello, {parent.name.split(/\s+/)[0]}</h1>
          {signOut}
        </div>
        <EmptyState icon={<UsersIcon className="h-8 w-8" />} title="No child linked yet" description="AlmaED will link your child's account to yours soon." />
      </div>
    );
  }

  const now = new Date();
  const [memberships, attendance, enrollments] = await Promise.all([
    prisma.batchStudent.findMany({
      where: { studentId: child.id, batch: { archivedAt: null } },
      select: {
        batch: {
          select: {
            id: true,
            name: true,
            teacher: { select: { name: true } },
            classes: { where: { status: 'SCHEDULED', scheduledAt: { gte: now } }, orderBy: { scheduledAt: 'asc' }, take: 3, select: { id: true, scheduledAt: true, topic: true } },
          },
        },
      },
    }),
    prisma.attendance.findMany({ where: { studentId: child.id }, select: { present: true } }),
    prisma.enrollment.findMany({ where: { studentId: child.id }, orderBy: { endsAt: 'desc' } }),
  ]);
  const upcoming = memberships
    .flatMap((m) => m.batch.classes.map((c) => ({ ...c, batch: m.batch.name })))
    .sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime())
    .slice(0, 5);
  const current = enrollments.find((e) => e.endsAt > now);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Hello, {parent.name.split(/\s+/)[0]}</h1>
        {signOut}
      </div>
      {children.length > 1 && (
        <nav aria-label="Children" className="flex flex-wrap gap-2">
          {children.map((c) => (
            <Link key={c.id} href={`/parent?child=${c.id}`} className={buttonVariants({ size: 'sm', variant: c.id === child.id ? 'primary' : 'secondary' })}>
              {c.name.split(/\s+/)[0]}
            </Link>
          ))}
        </nav>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent>
            <p className="text-xs text-ink-subtle">Classes left</p>
            <p className="text-2xl font-bold">{current ? `${current.classesRemaining} of ${current.classesPurchased}` : '—'}</p>
            <p className="text-xs text-ink-muted">
              {current ? `${planById(current.planId) ? planLabel(planById(current.planId)!) : current.planId} · until ${formatIstDay(current.endsAt)}` : 'No active plan'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <p className="text-xs text-ink-subtle">Attendance</p>
            <p className="text-2xl font-bold">{attendance.length ? `${attendance.filter((a) => a.present).length} of ${attendance.length}` : '—'}</p>
            <p className="text-xs text-ink-muted">classes attended (as marked by the mentor)</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <p className="text-xs text-ink-subtle">Mentor</p>
            <p className="text-2xl font-bold">{[...new Set(memberships.map((m) => m.batch.teacher.name.split(/\s+/)[0]))].join(', ') || '—'}</p>
            <p className="text-xs text-ink-muted">{memberships.map((m) => m.batch.name).join(', ')}</p>
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{child.name.split(/\s+/)[0]}&rsquo;s upcoming classes</CardTitle>
        </CardHeader>
        <CardContent>
          {upcoming.length === 0 ? (
            <EmptyState icon={<CalendarIcon className="h-8 w-8" />} title="No upcoming classes" />
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {upcoming.map((c) => (
                <li key={c.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                  <span className="font-medium">
                    {formatIstDayLabel(c.scheduledAt)}, {formatIstTime(c.scheduledAt)} IST
                  </span>
                  <span className="text-ink-muted">
                    {c.batch}
                    {c.topic && ` · ${c.topic}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
