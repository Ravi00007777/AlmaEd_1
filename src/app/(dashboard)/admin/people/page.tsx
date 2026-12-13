import { prisma } from '@/lib/prisma';
import { getInactiveUserIds } from '@/lib/user-status';
import { getLeads } from '@/lib/leads';
import { formatIstDayLabel, istYmd } from '@/lib/ist';
import { PageHeader } from '@/components/ui/page-header';
import { AreaCard, AreaRow, AreaStat } from '@/components/area-card';
import { liveBatch } from '@/lib/workspace';

// Admin → People: the area's overview. Leads to call back, students not in a batch yet, teachers
// without a batch, and who joined this month.
export default async function PeopleOverviewPage() {
  const today = istYmd(new Date());
  const monthStart = new Date(`${today.slice(0, 8)}01T00:00:00+05:30`);
  const [users, leads] = await Promise.all([
    prisma.user.findMany({
      where: { role: { in: ['STUDENT', 'TEACHER'] } },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        role: true,
        createdAt: true,
        _count: { select: { batchMemberships: { where: { batch: liveBatch() } }, teachingBatches: { where: liveBatch() } } },
      },
    }),
    getLeads(),
  ]);
  const inactive = await getInactiveUserIds(users.map((u) => u.id));
  const active = users.filter((u) => !inactive.has(u.id));
  const students = active.filter((u) => u.role === 'STUDENT');
  const teachers = active.filter((u) => u.role === 'TEACHER');
  const noBatch = students.filter((s) => s._count.batchMemberships === 0);
  const idleTeachers = teachers.filter((t) => t._count.teachingBatches === 0);
  const joined = students.filter((s) => s.createdAt >= monthStart);
  const open = leads.filter((l) => l.status === 'NEW' || l.status === 'CONTACTED');
  const due = open.filter((l) => l.followUpOn && l.followUpOn <= today);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="People" description="Students, teachers and leads: who needs something from you." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AreaStat label="Students" value={students.length} href="/admin/students" />
        <AreaStat label="Teachers" value={teachers.length} href="/admin/teachers" />
        <AreaStat label="Open leads" value={open.length} href="/admin/leads" />
        <AreaStat label="Joined this month" value={joined.length} href="/admin/students" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <AreaCard title="Leads to follow up today" count={due.length} href="/admin/leads?status=due" empty="No follow-ups due.">
          {due.slice(0, 8).map((l) => (
            <AreaRow key={l.id} href="/admin/leads?status=due" title={l.name} meta={`${l.source} · ${formatIstDayLabel(l.createdAt)}`} />
          ))}
        </AreaCard>
        <AreaCard title="Students without a batch" count={noBatch.length} href="/admin/students?batch=no" empty="Every student is in a batch.">
          {noBatch.slice(0, 8).map((s) => (
            <AreaRow key={s.id} href={`/admin/students/${s.id}`} title={s.name} meta={`added ${formatIstDayLabel(s.createdAt)}`} />
          ))}
        </AreaCard>
        <AreaCard title="Teachers without a batch" count={idleTeachers.length} href="/admin/teachers?sort=batches&dir=asc" empty="Every teacher has a batch.">
          {idleTeachers.slice(0, 8).map((t) => (
            <AreaRow key={t.id} href={`/admin/teachers/${t.id}`} title={t.name} />
          ))}
        </AreaCard>
        <AreaCard title="Joined this month" count={joined.length} href="/admin/students" empty="No new students this month yet.">
          {joined.slice(0, 8).map((s) => (
            <AreaRow key={s.id} href={`/admin/students/${s.id}`} title={s.name} meta={formatIstDayLabel(s.createdAt)} />
          ))}
        </AreaCard>
      </div>
    </div>
  );
}
