import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { greeting } from '@/lib/greeting';
import { navItems } from '@/lib/nav';
import { count, Workspace, type Task } from '@/components/workspace';
import { getInactiveUserIds } from '@/lib/user-status';
import { PageHeader } from '@/components/ui/page-header';
import { MissingNotesCard } from '@/components/missing-notes-card';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { BatchesTable, findBatchesWithNextClass } from './batches/batches-table';
import { BookOpenIcon, CalendarIcon } from '@/components/ui/icons';
import { buttonVariants } from '@/components/ui/button';
import { calendarConfigured, connectedEmail } from '@/lib/google-calendar';
import { formatRupees } from '@/lib/upi';
import { adminWorkspace, liveBatch } from '@/lib/workspace';

export default async function AdminHomePage({ searchParams }: { searchParams: { calendar?: string } }) {
  // Fees asked for and not yet received; overdue once a week old.
  const OVERDUE_DAYS = 7;
  const now = new Date();
  const [session, allTeacherIds, allStudentIds, batchCount, due, overdue, moves, extras, demos] = await Promise.all([
    auth(),
    // The Zoom dashboard counts its own batches' people; the main one everyone, as before.
    prisma.user.findMany({ where: { role: 'TEACHER', ...(adminWorkspace() === 'zoom' && { teachingBatches: { some: liveBatch() } }) }, select: { id: true } }),
    prisma.user.findMany({ where: { role: 'STUDENT', ...(adminWorkspace() === 'zoom' && { batchMemberships: { some: { batch: liveBatch() } } }) }, select: { id: true } }),
    prisma.batch.count({ where: liveBatch() }),
    prisma.payment.aggregate({ where: { status: 'PENDING' }, _count: true, _sum: { amount: true } }),
    prisma.payment.aggregate({ where: { status: 'PENDING', createdAt: { lt: new Date(Date.now() - OVERDUE_DAYS * 864e5) } }, _count: true, _sum: { amount: true } }),
    prisma.rescheduleRequest.count({ where: { status: 'PENDING' } }),
    prisma.classBooking.count({ where: { status: 'PENDING', at: { gt: now } } }),
    prisma.demoRequest.count({ where: { status: 'NEW' } }),
  ]);

  const calendarEmail = await connectedEmail();
  const calendarNote = {
    connected: 'Google Calendar connected. Classes appear in calendars within a few minutes.',
    failed: 'Could not connect Google Calendar. Try again, with the AlmaEd Google account.',
    'not-configured': 'Google Calendar is not set up on the server yet (GOOGLE_CLIENT_ID/SECRET).',
  }[searchParams.calendar ?? ''];

  const inactiveIds = await getInactiveUserIds([...allTeacherIds, ...allStudentIds].map((u) => u.id));
  const teacherCount = allTeacherIds.filter((t) => !inactiveIds.has(t.id)).length;
  const studentCount = allStudentIds.filter((s) => !inactiveIds.has(s.id)).length;

  const stats = [
    { label: 'Teachers', value: teacherCount, href: '/admin/teachers' },
    { label: 'Students', value: studentCount, href: '/admin/students' },
    { label: 'Batches', value: batchCount, href: '/admin/batches' },
    { label: 'Fees due', value: `${formatRupees(Number(due._sum.amount ?? 0))} · ${due._count}`, href: '/admin/payments' },
    { label: `Overdue ${OVERDUE_DAYS}+ days`, value: `${formatRupees(Number(overdue._sum.amount ?? 0))} · ${overdue._count}`, href: '/admin/payments' },
  ];

  // What's waiting for admin, for the Tasks card.
  const tasks = [
    moves && { href: '/admin/reschedules', label: `${count(moves, 'class move')} to approve`, hint: 'Asked by students or teachers' },
    extras && { href: '/admin/reschedules', label: count(extras, 'extra class request'), hint: 'Waiting for a decision' },
    demos && { href: '/admin/demos', label: count(demos, 'new demo request'), hint: 'Call back and book a demo' },
    overdue._count && { href: '/admin/payments', label: `${count(overdue._count, 'fee')} overdue`, hint: `Asked for over ${OVERDUE_DAYS} days ago` },
  ].filter((t): t is Task => !!t);

  // Soonest next class first; batches with nothing scheduled go last.
  const upcoming = (await findBatchesWithNextClass())
    .sort((a, b) => (a.classes[0]?.scheduledAt.getTime() ?? Infinity) - (b.classes[0]?.scheduledAt.getTime() ?? Infinity))
    .slice(0, 8);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={greeting(session?.user.name)} description="Here’s what needs you today. Times are in IST." />
      <Workspace
        tiles={navItems('ADMIN', ['/admin/students', '/admin/teachers', '/admin/batches', '/admin/calendar', '/admin/reschedules', '/admin/payments', '/admin/class-reports', '/admin/reports'])}
        tasks={tasks}
      />

      {/* gap-px over a line-coloured card draws the dividers between the cells */}
      <Card className="grid grid-cols-2 gap-px overflow-hidden bg-line sm:grid-cols-3 lg:grid-cols-5">
        {stats.map((stat) => (
          <Link key={stat.label} href={stat.href} className="group bg-surface px-5 py-4 transition-colors hover:bg-surface-muted last:col-span-2 lg:last:col-span-1">
            <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-ink-subtle">{stat.label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-ink group-hover:text-primary-600">{stat.value}</p>
          </Link>
        ))}
      </Card>

      <MissingNotesCard workspace={adminWorkspace()} />

      {/* Classes go out as Google Calendar invites from this account (see lib/google-calendar.ts). */}
      <Card className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <CalendarIcon className="mt-0.5 h-5 w-5 flex-none text-ink-subtle" />
          <div>
            <p className="text-sm font-medium text-ink">
              Google Calendar{' '}
              {calendarEmail ? <Badge variant="success">Connected</Badge> : <Badge variant="warning">Not connected</Badge>}
            </p>
            <p className="mt-0.5 text-[13px] text-ink-subtle">
              {calendarEmail
                ? `${calendarEmail}. Reminder emails go out 30 minutes before each class, and the next 30 days of classes are kept in each batch's teacher and family calendars. If Google limits the account, it retries every 6 hours.`
                : 'Connect the AlmaEd Google account to put classes in calendars and send reminder emails from it.'}
            </p>
            {calendarNote && <p className="mt-1 text-sm font-medium text-ink">{calendarNote}</p>}
          </div>
        </div>
        {calendarConfigured() && (
          <a href="/api/google-calendar/connect" className={buttonVariants({ variant: calendarEmail ? 'secondary' : 'primary', size: 'sm', className: 'flex-none' })}>
            {calendarEmail ? 'Reconnect' : 'Connect Google Calendar'}
          </a>
        )}
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Upcoming by batch</CardTitle>
          <Link href="/admin/batches" className="text-sm font-medium text-primary-600 hover:underline">
            View all batches
          </Link>
        </CardHeader>
        <CardContent>
          {upcoming.length === 0 ? (
            <EmptyState icon={<BookOpenIcon className="h-8 w-8" />} title="No batches yet" description="Create a batch to pair a teacher with students." />
          ) : (
            <BatchesTable batches={upcoming} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
