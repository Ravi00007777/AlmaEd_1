import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { ACTIVITY_KINDS } from '@/lib/activity';
import { formatIst } from '@/lib/ist';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';

const LABEL: Record<(typeof ACTIVITY_KINDS)[number], string> = {
  class: 'Classes',
  payment: 'Payments',
  reschedule: 'Reschedules',
  payout: 'Payouts',
  holiday: 'Holidays',
  leave: 'Leave',
  agreement: 'Agreement',
};

// The latest 200 changes, newest first, optionally of one kind.
export default async function AdminActivityPage({ searchParams }: { searchParams: { kind?: string } }) {
  const kind = ACTIVITY_KINDS.find((k) => k === searchParams.kind);
  const rows = await prisma.activityLog.findMany({
    where: kind ? { kind } : {},
    include: { actor: { select: { name: true, role: true } } },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  const chip = (k: string | undefined, label: string) => (
    <Link
      key={label}
      href={k ? `?kind=${k}` : '?'}
      className={cn('rounded-full border px-3 py-1 text-xs', kind === k ? 'border-primary-600 bg-primary-50 font-medium text-primary-700' : 'border-line text-ink-muted hover:text-ink')}
    >
      {label}
    </Link>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Activity" description="Who moved or cancelled classes, marked payments, decided reschedules, set pay and added holidays or leave. Times in IST." />
      <div className="flex flex-wrap gap-2">
        {chip(undefined, 'All')}
        {ACTIVITY_KINDS.map((k) => chip(k, LABEL[k]))}
      </div>
      <Card>
        <CardContent className="pt-4">
          {rows.length === 0 ? (
            <p className="text-sm text-ink-muted">Nothing yet. Changes are recorded from now on.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line text-sm">
              {rows.map((r) => (
                <li key={r.id} className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:items-baseline sm:gap-4">
                  <span className="w-44 flex-none tabular-nums text-xs text-ink-subtle">{formatIst(r.createdAt)}</span>
                  <span className="flex-1 text-ink">{r.text}</span>
                  <span className="text-xs text-ink-subtle">{r.actor ? `${r.actor.name} (${r.actor.role.toLowerCase()})` : 'System'}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
