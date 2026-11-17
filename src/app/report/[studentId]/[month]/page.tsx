import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { siblingIds } from '@/lib/family';
import { monthLabel } from '@/lib/monthly-report';
import { reportFacts } from '@/lib/monthly-report-data';
import { formatIstDay } from '@/lib/ist';
import { Logo } from '@/components/ui/logo';
import { PrintButton } from '@/components/print-button';

export const metadata: Metadata = { title: 'Progress report · AlmaEd' };

// A sent monthly progress report as a page to read or save as a PDF (like Wise's "Send as PDF").
// Admin, the student (the family shares that login), or a brother or sister admin linked.
export default async function ProgressReportPage({ params }: { params: { studentId: string; month: string } }) {
  const session = await auth();
  if (!session || !/^\d{4}-\d{2}$/.test(params.month)) notFound();
  const me = session.user;
  const allowed = me.role === 'ADMIN' || me.id === params.studentId || (me.role === 'STUDENT' && (await siblingIds(me.id)).includes(params.studentId));
  if (!allowed) notFound();
  const report = await prisma.progressReport.findUnique({
    where: { studentId_month: { studentId: params.studentId, month: params.month } },
    select: { body: true, sentAt: true, student: { select: { name: true } } },
  });
  if (!report) notFound();
  const f = (await reportFacts([params.studentId], params.month)).get(params.studentId)!;

  return (
    <main className="mx-auto max-w-2xl bg-surface px-6 py-10 text-ink print:max-w-none print:px-0 print:py-0">
      <div className="mb-8 flex items-center justify-between border-b-2 border-primary-600 pb-4">
        <Logo className="text-2xl" />
        <PrintButton label="Download PDF" />
      </div>
      <h1 className="text-2xl font-bold tracking-tight">{report.student.name}</h1>
      <p className="mt-1 text-sm text-ink-muted">
        Progress report · {monthLabel(params.month)} · sent {formatIstDay(report.sentAt)}
      </p>
      <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
        {f.marked > 0 && (
          <>
            <dt className="text-ink-subtle">Classes attended</dt>
            <dd>
              {f.attended} of {f.marked}
            </dd>
          </>
        )}
        {f.topics.length > 0 && (
          <>
            <dt className="text-ink-subtle">Topics</dt>
            <dd>{f.topics.join(', ')}</dd>
          </>
        )}
      </dl>
      <div className="mt-6 flex flex-col gap-4 text-[15px] leading-relaxed">
        {report.body
          .split(/\n\s*\n/)
          .map((p) => p.trim())
          .filter(Boolean)
          .map((p, i) => (
            <p key={i} className="whitespace-pre-line">
              {p}
            </p>
          ))}
      </div>
      <p className="mt-10 border-t border-line pt-4 text-xs text-ink-subtle">Team AlmaED · +91 73630 88804 · almaed021@gmail.com</p>
    </main>
  );
}
