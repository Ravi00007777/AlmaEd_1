import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';
import { ChevronLeftIcon } from '@/components/ui/icons';
import { formatIst } from '@/lib/ist';
import { LEAD_STATUSES, STATUS_LABEL, gradeLabel, waLink } from '@/lib/leads';
import { addLeadNote, updateLead } from '../actions';

export default async function LeadPage({ params }: { params: { id: string } }) {
  const lead = await prisma.lead.findUnique({ where: { id: params.id }, include: { notes: { orderBy: { createdAt: 'desc' } } } });
  if (!lead) notFound();
  const admins = await prisma.user.findMany({ where: { role: 'ADMIN', isActive: true }, select: { id: true, name: true } });
  const adminName = new Map(admins.map((a) => [a.id, a.name]));
  const firstName = lead.parentName.trim().split(/\s+/)[0];
  const control = 'h-9 rounded border border-line bg-surface px-2 text-sm text-ink focus:border-primary-500 focus:outline-none';
  const details: [string, string][] = [
    ['Child', `${gradeLabel(lead.grade)}${lead.board ? ` · ${lead.board}` : ''}`],
    ['Subjects', lead.subjects.join(', ') || '—'],
    ['Goal', lead.goal ?? '—'],
    ['City', lead.city ?? '—'],
    ['Preferred time', lead.slot ?? '—'],
    ['Email', lead.email ?? '—'],
    ['Source', lead.source === 'diagnostic' ? 'Free diagnostic' : 'Demo booking'],
    ['Received', formatIst(lead.createdAt)],
    ...(lead.referralCode
      ? ([['Referred by', `${(await prisma.parent.findUnique({ where: { referralCode: lead.referralCode }, select: { name: true } }))?.name ?? 'A parent'} (${lead.referralCode})`]] as [string, string][])
      : []),
  ];

  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/leads" className="-mb-3 inline-flex items-center gap-1 self-start text-sm font-medium text-ink-subtle hover:text-ink">
        <ChevronLeftIcon className="h-4 w-4" />
        Leads
      </Link>
      <Card>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold text-ink">{lead.parentName}</h1>
              <p className="text-sm tabular-nums text-ink-subtle">+{lead.phone}</p>
            </div>
            <div className="flex gap-2">
              {/* Opens WhatsApp on the admin's own phone or computer; nothing goes through the relay. */}
              <a href={waLink(lead.phone, `Hi ${firstName}, this is AlmaED about your free demo class.`)} target="_blank" rel="noreferrer" className={buttonVariants({ size: 'sm' })}>
                WhatsApp
              </a>
              <a href={`tel:+${lead.phone}`} className={buttonVariants({ size: 'sm', variant: 'secondary' })}>
                Call
              </a>
            </div>
          </div>
          <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            {details.map(([k, v]) => (
              <div key={k} className="flex gap-2">
                <dt className="w-32 flex-none text-ink-subtle">{k}</dt>
                <dd className="text-ink">{v}</dd>
              </div>
            ))}
          </dl>
          <form key={`${lead.status}|${lead.counsellorId}`} action={updateLead} className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <input type="hidden" name="leadId" value={lead.id} />
            <select name="status" defaultValue={lead.status} aria-label="Status" className={control}>
              {LEAD_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
            <select name="counsellorId" defaultValue={lead.counsellorId ?? ''} aria-label="Counsellor" className={control}>
              <option value="">No counsellor</option>
              {admins.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <button type="submit" className={buttonVariants({ size: 'sm', variant: 'secondary' })}>
              Save
            </button>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Notes</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <form action={addLeadNote} className="flex flex-col gap-2">
            <input type="hidden" name="leadId" value={lead.id} />
            <textarea name="body" required rows={3} maxLength={2000} placeholder="What happened on the call, next step…" aria-label="New note" className="rounded border border-line p-2 text-sm text-ink focus:border-primary-500 focus:outline-none" />
            <button type="submit" className={buttonVariants({ size: 'sm', className: 'self-start' })}>
              Add note
            </button>
          </form>
          <ul className="flex flex-col divide-y divide-line">
            {lead.notes.map((n) => (
              <li key={n.id} className="py-3 text-sm">
                <p className="whitespace-pre-wrap text-ink">{n.body}</p>
                <p className="mt-1 text-xs text-ink-subtle">
                  {n.authorId === 'system' ? 'Automatic' : (adminName.get(n.authorId) ?? 'Admin')} · {formatIst(n.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
