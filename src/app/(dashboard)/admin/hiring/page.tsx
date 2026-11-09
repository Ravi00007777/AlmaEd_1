import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { buttonVariants } from '@/components/ui/button';
import { GraduationCapIcon } from '@/components/ui/icons';
import { formatIst } from '@/lib/ist';
import { waLink } from '@/lib/leads';
import { HIRING_STAGES, STAGE_LABEL, type HiringStage } from './stages';
import { updateApplication } from './actions';

// Admin → Hiring: applications from /teach, by stage. Onboarding a mentor still means adding them in
// Teachers (their own login); this is only the pipeline.
export default async function HiringPage({ searchParams }: { searchParams: { stage?: string } }) {
  const stage = HIRING_STAGES.includes(searchParams.stage as HiringStage) ? (searchParams.stage as HiringStage) : 'APPLIED';
  const [apps, counts] = await Promise.all([
    prisma.mentorApplication.findMany({ where: { status: stage }, orderBy: { createdAt: 'desc' }, take: 200 }),
    prisma.mentorApplication.groupBy({ by: ['status'], _count: true }),
  ]);
  const count = new Map(counts.map((c) => [c.status, c._count]));
  const control = 'h-9 rounded border border-line bg-surface px-2 text-sm text-ink focus:border-primary-500 focus:outline-none';
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Hiring" description="Mentor applications from the Teach with AlmaED page (/teach). Notes are for admin only." />
      <nav aria-label="Stage" className="flex flex-wrap gap-2">
        {HIRING_STAGES.map((s) => (
          <Link key={s} href={`/admin/hiring?stage=${s}`} className={buttonVariants({ size: 'sm', variant: s === stage ? 'primary' : 'secondary' })}>
            {STAGE_LABEL[s]} <span className="tabular-nums opacity-70">{count.get(s) ?? 0}</span>
          </Link>
        ))}
      </nav>
      {apps.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState icon={<GraduationCapIcon className="h-8 w-8" />} title={`No applications in ${STAGE_LABEL[stage]}`} />
          </CardContent>
        </Card>
      ) : (
        apps.map((a) => (
          <Card key={a.id} id={a.id} className="scroll-mt-20">
            <CardContent className="flex flex-col gap-2 text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <span className="font-semibold">
                  {a.name} · {a.college}
                </span>
                <span className="text-xs text-ink-subtle">{formatIst(a.createdAt)}</span>
              </div>
              <p className="text-ink-muted">
                {a.degree} · {a.subjects.join(', ')} · {a.classes.join(', ')}
              </p>
              <p>
                <a href={`mailto:${a.email}`} className="text-primary-600 hover:underline">
                  {a.email}
                </a>
                {' · '}
                <a href={waLink(a.phone)} target="_blank" rel="noreferrer" className="text-primary-600 hover:underline">
                  WhatsApp +{a.phone}
                </a>
              </p>
              {a.availability && <p>Availability: {a.availability}</p>}
              {a.experience && <p className="whitespace-pre-wrap text-ink-muted">{a.experience}</p>}
              <form key={`${a.status}|${a.notes}`} action={updateApplication} className="flex flex-col gap-2 border-t border-line pt-3 sm:flex-row sm:items-start">
                <input type="hidden" name="id" value={a.id} />
                <select name="status" defaultValue={a.status} aria-label="Stage" className={control}>
                  {HIRING_STAGES.map((s) => (
                    <option key={s} value={s}>
                      {STAGE_LABEL[s]}
                    </option>
                  ))}
                </select>
                <textarea name="notes" rows={1} maxLength={2000} defaultValue={a.notes ?? ''} placeholder="Notes (admin only)" aria-label="Notes" className="flex-1 rounded border border-line px-2 py-1.5 text-sm" />
                <button type="submit" className={buttonVariants({ size: 'sm', variant: 'secondary' })}>
                  Save
                </button>
              </form>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
