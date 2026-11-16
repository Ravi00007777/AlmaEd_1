import Link from 'next/link';
import { getLeads, LEAD_STATUSES, type LeadStatus } from '@/lib/leads';
import { formatIstDayLabel, istYmd } from '@/lib/ist';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table';
import { EmptyState } from '@/components/ui/empty-state';
import { buttonVariants } from '@/components/ui/button';
import { UsersIcon } from '@/components/ui/icons';
import { saveLead } from './actions';

// Admin → Leads: everyone who asked for a demo or took the free trial in the last 6 months, and
// whether they've been called, joined or said no. Follow-ups due today or earlier are flagged.
export default async function LeadsPage({ searchParams }: { searchParams: { status?: string } }) {
  const all = await getLeads();
  const today = istYmd(new Date());
  const open = (s: LeadStatus) => s === 'NEW' || s === 'CONTACTED';
  const due = all.filter((l) => open(l.status) && l.followUpOn && l.followUpOn <= today).length;
  const filter = searchParams.status === 'due' || searchParams.status! in LEAD_STATUSES ? searchParams.status! : 'open';
  const leads = all.filter((l) =>
    filter === 'open' ? open(l.status) : filter === 'due' ? open(l.status) && !!l.followUpOn && l.followUpOn <= today : l.status === filter,
  );
  const tabs = [
    ['open', `To do (${all.filter((l) => open(l.status)).length})`],
    ['due', `Follow up today (${due})`],
    ...Object.entries(LEAD_STATUSES).map(([k, v]) => [k, `${v} (${all.filter((l) => l.status === k).length})`]),
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Leads"
        description="Demo requests from /book and free-trial sign-ups from /register, last 6 months. A trial account added to a batch counts as joined."
        action={
          <a href="/admin/leads/export" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            Download CSV
          </a>
        }
      />
      <div className="flex flex-wrap gap-2 text-sm">
        {tabs.map(([k, label]) => (
          <Link key={k} href={`/admin/leads?status=${k}`} className={buttonVariants({ variant: filter === k ? 'primary' : 'ghost', size: 'sm' })}>
            {label}
          </Link>
        ))}
      </div>
      <Card>
        <CardContent className="pt-4">
          {leads.length === 0 ? (
            <EmptyState icon={<UsersIcon className="h-8 w-8" />} title="No leads here" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Person</TableHead>
                  <TableHead>From</TableHead>
                  <TableHead>Status, follow-up and note</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leads.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="align-top">
                      <p className="font-medium text-ink">{l.name}</p>
                      <p className="text-xs text-ink-subtle">{[l.phone, l.email].filter(Boolean).join(' · ')}</p>
                      {l.detail && <p className="text-xs text-ink-muted">{l.detail}</p>}
                    </TableCell>
                    <TableCell className="whitespace-nowrap align-top text-sm">
                      {l.source}
                      <p className="text-xs text-ink-subtle">{formatIstDayLabel(l.createdAt)}</p>
                    </TableCell>
                    <TableCell className="align-top">
                      <form action={saveLead} className="flex flex-wrap items-center gap-2 text-sm">
                        <input type="hidden" name="id" value={l.id} />
                        <select name="status" defaultValue={l.status} aria-label="Status" className="rounded-md border border-line px-2 py-1.5">
                          {Object.entries(LEAD_STATUSES).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v}
                            </option>
                          ))}
                        </select>
                        <input
                          type="date"
                          name="followUpOn"
                          defaultValue={l.followUpOn ?? ''}
                          aria-label="Follow up on"
                          className={`rounded-md border px-2 py-1.5 ${open(l.status) && l.followUpOn && l.followUpOn <= today ? 'border-warning text-warning' : 'border-line'}`}
                        />
                        <input name="note" defaultValue={l.note ?? ''} maxLength={500} placeholder="Note" aria-label="Note" className="min-w-40 flex-1 rounded-md border border-line px-2 py-1.5" />
                        <button type="submit" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
                          Save
                        </button>
                      </form>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
