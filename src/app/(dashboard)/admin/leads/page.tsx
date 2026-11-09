import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/page-header';
import { Card } from '@/components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table';
import { EmptyState } from '@/components/ui/empty-state';
import { buttonVariants } from '@/components/ui/button';
import { PhoneIcon } from '@/components/ui/icons';
import { formatIstDayLabel, formatIstTime } from '@/lib/ist';
import { LEAD_STATUSES, STATUS_LABEL, gradeLabel, waLink, type LeadStatusName } from '@/lib/leads';

// Admin → Leads: families from the booking flow and the free diagnostic, by pipeline status.
export default async function LeadsPage({ searchParams }: { searchParams: { status?: string; q?: string; source?: string; counsellor?: string } }) {
  const status = LEAD_STATUSES.includes(searchParams.status as LeadStatusName) ? (searchParams.status as LeadStatusName) : undefined;
  const q = searchParams.q?.trim();
  const where: Prisma.LeadWhereInput = {
    ...(status && { status }),
    ...(searchParams.source && { source: searchParams.source }),
    ...(searchParams.counsellor && { counsellorId: searchParams.counsellor === 'none' ? null : searchParams.counsellor }),
    ...(q && {
      OR: [{ parentName: { contains: q, mode: 'insensitive' } }, { phone: { contains: q.replace(/\D/g, '') || q } }, { city: { contains: q, mode: 'insensitive' } }],
    }),
  };
  const [leads, counts, admins, referrers] = await Promise.all([
    prisma.lead.findMany({ where, orderBy: { createdAt: 'desc' }, take: 200 }),
    prisma.lead.groupBy({ by: ['status'], _count: true }),
    prisma.user.findMany({ where: { role: 'ADMIN', isActive: true }, select: { id: true, name: true } }),
    prisma.parent.findMany({ where: { referralCode: { not: null } }, select: { referralCode: true, name: true } }),
  ]);
  const referrer = new Map(referrers.map((r) => [r.referralCode, r.name]));
  const count = new Map(counts.map((c) => [c.status, c._count]));
  const adminName = new Map(admins.map((a) => [a.id, a.name]));
  const href = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries({ ...searchParams, ...patch }).filter((e): e is [string, string] => !!e[1]));
    return `/admin/leads${p.size ? `?${p}` : ''}`;
  };
  const control = 'h-9 rounded border border-line bg-surface px-2 text-sm text-ink focus:border-primary-500 focus:outline-none';

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Leads" description="Families who booked a free demo or took the free diagnostic. Times are in IST." />
      {/* The pipeline: one chip per status, with its count. */}
      <nav aria-label="Status" className="flex flex-wrap gap-2">
        <Link href={href({ status: undefined })} className={buttonVariants({ size: 'sm', variant: status ? 'secondary' : 'primary' })}>
          All
        </Link>
        {LEAD_STATUSES.map((s) => (
          <Link key={s} href={href({ status: s })} className={buttonVariants({ size: 'sm', variant: status === s ? 'primary' : 'secondary' })}>
            {STATUS_LABEL[s]} <span className="tabular-nums opacity-70">{count.get(s) ?? 0}</span>
          </Link>
        ))}
      </nav>
      <form className="flex flex-wrap items-center gap-2">
        {status && <input type="hidden" name="status" value={status} />}
        <input name="q" defaultValue={q} placeholder="Name, phone or city" aria-label="Search" className={control} />
        <select name="source" defaultValue={searchParams.source ?? ''} aria-label="Source" className={control}>
          <option value="">All sources</option>
          <option value="book">Demo booking</option>
          <option value="diagnostic">Diagnostic</option>
        </select>
        <select name="counsellor" defaultValue={searchParams.counsellor ?? ''} aria-label="Counsellor" className={control}>
          <option value="">Any counsellor</option>
          <option value="none">Unassigned</option>
          {admins.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <button type="submit" className={buttonVariants({ size: 'sm', variant: 'secondary' })}>
          Filter
        </button>
      </form>
      <Card>
        <div className="p-4 sm:p-6">
          {leads.length === 0 ? (
            <EmptyState icon={<PhoneIcon className="h-8 w-8" />} title="No leads here" description="New demo bookings and diagnostic results show up here." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Parent</TableHead>
                  <TableHead>Child</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Counsellor</TableHead>
                  <TableHead>Received</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leads.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell>
                      <Link href={`/admin/leads/${l.id}`} className="font-medium text-primary-600 hover:underline">
                        {l.parentName}
                      </Link>
                      <span className="block text-xs text-ink-subtle">
                        {l.city ?? '—'} · {l.source === 'diagnostic' ? 'Diagnostic' : 'Demo booking'}
                        {l.referralCode && ` · referred by ${referrer.get(l.referralCode) ?? l.referralCode}`}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm">
                      {gradeLabel(l.grade)}
                      {l.board && ` · ${l.board}`}
                      <span className="block text-xs text-ink-subtle">{[l.goal, l.subjects.join(', ')].filter(Boolean).join(' · ')}</span>
                    </TableCell>
                    <TableCell className="text-sm">
                      <a href={waLink(l.phone)} target="_blank" rel="noreferrer" className="text-primary-600 hover:underline">
                        WhatsApp
                      </a>
                      {' · '}
                      <a href={`tel:+${l.phone}`} className="text-primary-600 hover:underline">
                        Call
                      </a>
                      <span className="block text-xs tabular-nums text-ink-subtle">+{l.phone}</span>
                    </TableCell>
                    <TableCell className="text-sm">{STATUS_LABEL[l.status]}</TableCell>
                    <TableCell className="text-sm">{(l.counsellorId && adminName.get(l.counsellorId)) ?? '—'}</TableCell>
                    <TableCell className="text-sm text-ink-subtle">
                      {formatIstDayLabel(l.createdAt)}, {formatIstTime(l.createdAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </Card>
    </div>
  );
}
