import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { getInactiveUserIds } from '@/lib/user-status';
import { PageHeader } from '@/components/ui/page-header';
import { Card } from '@/components/ui/card';
import { UsersIcon, GraduationCapIcon, BookOpenIcon, CreditCardIcon, CalendarIcon, PlusIcon } from '@/components/ui/icons';
import { buttonVariants } from '@/components/ui/button';
import { calendarConfigured, connectedEmail } from '@/lib/google-calendar';

export default async function AdminHomePage({ searchParams }: { searchParams: { calendar?: string } }) {
  const [allTeacherIds, allStudentIds, batchCount, pendingPayments] = await Promise.all([
    prisma.user.findMany({ where: { role: 'TEACHER' }, select: { id: true } }),
    prisma.user.findMany({ where: { role: 'STUDENT' }, select: { id: true } }),
    prisma.batch.count({ where: { archivedAt: null } }),
    prisma.payment.count({ where: { status: 'PENDING' } }),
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

  const cards = [
    { label: 'Teachers', value: teacherCount, href: '/admin/teachers', icon: UsersIcon, tint: 'bg-primary-50 text-primary-600' },
    { label: 'Students', value: studentCount, href: '/admin/students', icon: GraduationCapIcon, tint: 'bg-accent-soft text-accent' },
    { label: 'Batches', value: batchCount, href: '/admin/batches', icon: BookOpenIcon, tint: 'bg-warning-soft text-warning' },
    { label: 'Pending payments', value: pendingPayments, href: '/admin/payments', icon: CreditCardIcon, tint: 'bg-danger-soft text-danger' },
  ];

  return (
    <div>
      <PageHeader
        title="Admin overview"
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/students/new" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
              <PlusIcon className="h-4 w-4" />
              Add student
            </Link>
            <Link href="/admin/batches/new" className={buttonVariants({ size: 'sm' })}>
              <PlusIcon className="h-4 w-4" />
              Create batch
            </Link>
          </div>
        }
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((card) => (
          <Link key={card.href} href={card.href} className="rounded-lg">
            <Card className="p-5 transition duration-200 ease-out hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-md">
              <div className={`mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg ${card.tint}`}>
                <card.icon className="h-5 w-5" />
              </div>
              <p className="text-3xl font-bold tracking-tight text-ink">{card.value}</p>
              <p className="text-sm font-medium text-ink-subtle">{card.label}</p>
            </Card>
          </Link>
        ))}
      </div>

      {/* Classes go out as Google Calendar invites from this account (see lib/google-calendar.ts). */}
      <Card className="mt-6 flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 flex-none items-center justify-center rounded-lg bg-primary-50 text-primary-600">
            <CalendarIcon className="h-5 w-5" />
          </span>
          <div>
            <p className="font-semibold text-ink">Google Calendar invites</p>
            <p className="text-sm text-ink-muted">
              {calendarEmail
                ? `Connected as ${calendarEmail}. Class reminders are emailed from this account 3 hours before each class, and the next 30 days of classes are added to each batch's teacher and family Google Calendars automatically (no invite emails, guest list hidden). If Google limits this account, it retries every 6 hours.`
                : 'Not connected. Connect the AlmaEd Google account to send every class as a calendar invite.'}
            </p>
            {calendarNote && <p className="mt-1 text-sm font-medium text-ink">{calendarNote}</p>}
          </div>
        </div>
        {calendarConfigured() && (
          <a href="/api/google-calendar/connect" className={buttonVariants({ variant: calendarEmail ? 'secondary' : 'primary', size: 'sm' })}>
            {calendarEmail ? 'Reconnect' : 'Connect Google Calendar'}
          </a>
        )}
      </Card>
    </div>
  );
}
