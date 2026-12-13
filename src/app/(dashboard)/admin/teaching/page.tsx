import { prisma } from '@/lib/prisma';
import { CLASS_MINUTES } from '@/lib/class-status';
import { band, classReports } from '@/lib/class-reports';
import { formatIstDayLabel, formatIstTime } from '@/lib/ist';
import { PageHeader } from '@/components/ui/page-header';
import { AreaCard, AreaRow, AreaStat } from '@/components/area-card';
import { adminWorkspace, liveBatch } from '@/lib/workspace';

// Admin → Teaching: the area's overview. Class reports to review, classes without notes, classes
// nobody recorded, and batches with nothing scheduled.
export default async function TeachingOverviewPage() {
  const now = new Date();
  const week = new Date(now.getTime() - 7 * 864e5);
  const ended = new Date(now.getTime() - CLASS_MINUTES * 60e3);
  const select = { id: true, scheduledAt: true, batch: { select: { id: true, name: true, teacher: { select: { name: true } } } } };
  const [reports, noNotes, missing, batches] = await Promise.all([
    classReports({ from: new Date(now.getTime() - 30 * 864e5), workspace: adminWorkspace() }),
    prisma.class.findMany({
      where: { status: { in: ['SCHEDULED', 'COMPLETED'] }, scheduledAt: { gte: week, lt: ended }, note: { is: null }, batch: liveBatch() },
      orderBy: { scheduledAt: 'desc' },
      select,
    }),
    prisma.class.findMany({ where: { scheduledAt: { gte: week }, recording: { status: 'MISSING' }, batch: liveBatch() }, orderBy: { scheduledAt: 'desc' }, select }),
    prisma.batch.findMany({
      where: liveBatch(),
      select: { id: true, name: true, teacher: { select: { name: true } }, _count: { select: { classes: { where: { status: 'SCHEDULED', scheduledAt: { gt: now } } } } } },
    }),
  ]);
  const toReview = reports.filter((r) => (band(r.a) === 'Critical' || band(r.a) === 'Review') && !r.a.review);
  const idle = batches.filter((b) => b._count.classes === 0);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Teaching" description="How classes are going: reports, notes, recordings and batches." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AreaStat label="Reports to review" value={toReview.length} href="/admin/class-reports" />
        <AreaStat label="Class reports, 30 days" value={reports.length} href="/admin/class-reports" />
        <AreaStat label="Classes without notes" value={noNotes.length} href="/admin" />
        <AreaStat label="Active batches" value={batches.length} href="/admin/batches" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <AreaCard title="Class reports to review" count={toReview.length} href="/admin/class-reports" empty="No Critical or Review reports waiting.">
          {toReview.slice(0, 8).map((r) => (
            <AreaRow key={r.classId} href="/admin/class-reports" title={`${band(r.a)} · ${r.batch}`} meta={`${r.teacher} · ${formatIstDayLabel(r.at)}`} />
          ))}
        </AreaCard>
        <AreaCard title="Classes without notes, last 7 days" count={noNotes.length} empty="Every class of the last 7 days has notes.">
          {noNotes.slice(0, 8).map((c) => (
            <AreaRow key={c.id} href={`/admin/batches/${c.batch.id}`} title={c.batch.name} meta={`${formatIstDayLabel(c.scheduledAt)}, ${formatIstTime(c.scheduledAt)} · ${c.batch.teacher.name}`} />
          ))}
        </AreaCard>
        <AreaCard title="Not recorded, last 7 days" count={missing.length} href="/admin/recordings" empty="No missing recordings.">
          {missing.slice(0, 8).map((c) => (
            <AreaRow key={c.id} href="/admin/recordings" title={c.batch.name} meta={`${formatIstDayLabel(c.scheduledAt)} · ${c.batch.teacher.name}`} />
          ))}
        </AreaCard>
        <AreaCard title="Batches with no class coming up" count={idle.length} href="/admin/batches" empty="Every batch has a class scheduled.">
          {idle.slice(0, 8).map((b) => (
            <AreaRow key={b.id} href={`/admin/batches/${b.id}`} title={b.name} meta={b.teacher.name} />
          ))}
        </AreaCard>
      </div>
    </div>
  );
}
