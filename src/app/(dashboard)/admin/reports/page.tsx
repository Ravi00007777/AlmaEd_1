import { notFound } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { buttonVariants } from '@/components/ui/button';
import { GraduationCapIcon } from '@/components/ui/icons';
import { formatIst } from '@/lib/ist';
import { lastMonth, monthLabel, reportDraft } from '@/lib/monthly-report';
import { AiReportButton } from '@/components/ai-report-button';
import { reportFacts } from '@/lib/monthly-report-data';
import { sendReport } from './actions';
import { liveBatch } from '@/lib/workspace';

// Admin → Reports: each batch student's month (IST) as numbers and a draft for the family, which admin
// edits and emails. Sent reports are kept, so the page shows who has had theirs.
export default async function ReportsPage({ searchParams }: { searchParams: { month?: string } }) {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') notFound();
  const month = /^\d{4}-\d{2}$/.test(searchParams.month ?? '') ? searchParams.month! : lastMonth();

  const students = await prisma.user.findMany({
    where: { role: 'STUDENT', isActive: true, batchMemberships: { some: { batch: liveBatch() } } },
    select: { id: true, name: true, email: true, altEmails: true, batchMemberships: { where: { batch: liveBatch() }, select: { batch: { select: { name: true } } } } },
    orderBy: { name: 'asc' },
  });
  const [facts, sent, drafts] = await Promise.all([
    reportFacts(students.map((s) => s.id), month),
    prisma.progressReport.findMany({ where: { month, studentId: { in: students.map((s) => s.id) } } }),
    prisma.reportDraft.findMany({ where: { month } }),
  ]);
  const sentFor = new Map(sent.map((r) => [r.studentId, r]));
  // AI drafts the cron makes in the first week of a month for last month.
  const draftFor = new Map(drafts.map((d) => [d.studentId, d.body]));

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Progress reports"
        description={`${monthLabel(month)} (IST). In the first week of each month AI drafts last month's reports for you. Check each draft, edit it, and email it to the family (the student's email and extra emails).`}
      />
      <form className="flex items-center gap-2">
        <input
          type="month"
          name="month"
          defaultValue={month}
          aria-label="Month"
          className="h-9 rounded border border-line px-2 text-sm text-ink focus:border-primary-500 focus:outline-none"
        />
        <button type="submit" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
          Show
        </button>
      </form>
      {students.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState icon={<GraduationCapIcon className="h-8 w-8" />} title="No students in batches" />
          </CardContent>
        </Card>
      ) : (
        students.map((s) => {
          const f = facts.get(s.id)!;
          const report = sentFor.get(s.id);
          return (
            <Card key={s.id}>
              <CardContent className="flex flex-col gap-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-semibold text-ink">
                    {s.name} <span className="text-sm font-normal text-ink-subtle">· {s.batchMemberships.map((m) => m.batch.name).join(', ')}</span>
                  </p>
                  <span className={`text-xs ${report ? 'text-success' : 'text-ink-subtle'}`}>
                    {report ? `Sent ${formatIst(report.sentAt)} ✓` : draftFor.has(s.id) ? 'AI draft ready · not sent' : 'Not sent'}
                    {report && (
                      <a href={`/report/${s.id}/${month}`} target="_blank" rel="noreferrer" className="ml-2 font-medium text-primary-600 hover:underline">
                        Open / PDF
                      </a>
                    )}
                  </span>
                </div>
                <p className="text-xs text-ink-muted">
                  Classes: {f.marked ? `attended ${f.attended} of ${f.marked} marked` : `${f.classesHeld} held, attendance not marked`} · Game rounds solved: {f.puzzlesSolved} · Big Day rooms: {f.roomsDone} · Doubts: {f.doubtsAsked}
                  {f.slips[0] && ` · Most missed: ${f.slips[0]}`}
                </p>
                <form key={report?.sentAt.toISOString()} action={sendReport} className="flex flex-col gap-2">
                  <input type="hidden" name="studentId" value={s.id} />
                  <input type="hidden" name="month" value={month} />
                  <textarea
                    id={`report-${s.id}`}
                    name="body"
                    rows={6}
                    required
                    maxLength={5000}
                    defaultValue={report?.body ?? draftFor.get(s.id) ?? reportDraft(s.name.trim().split(/\s+/)[0] ?? s.name, month, f)}
                    aria-label={`Report for ${s.name}`}
                    className="rounded border border-line p-2 text-sm text-ink focus:border-primary-500 focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center gap-3">
                    <button type="submit" className={buttonVariants({ size: 'sm', variant: report ? 'secondary' : 'primary' })}>
                      {report ? 'Send again' : 'Email to family'}
                    </button>
                    <AiReportButton studentId={s.id} month={month} boxId={`report-${s.id}`} />
                    <span className="text-xs text-ink-subtle">To {[s.email, ...s.altEmails].join(', ')}</span>
                  </div>
                </form>
              </CardContent>
            </Card>
          );
        })
      )}
    </div>
  );
}
