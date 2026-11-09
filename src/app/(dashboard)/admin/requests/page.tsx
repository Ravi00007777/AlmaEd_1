import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { buttonVariants } from '@/components/ui/button';
import { ChatBubbleIcon } from '@/components/ui/icons';
import { formatIst, formatIstDay, formatIstDayLabel, formatIstTime } from '@/lib/ist';
import { REQUEST_LABEL, REQUEST_STATUSES, REQUEST_TYPES, STATUS_TEXT, type RequestStatus, type RequestType } from '@/lib/requests';
import { updateRequest } from './actions';

// Admin → Requests: reschedules, leave, tickets and mentor-change requests from the parent portal.
export default async function RequestsPage({ searchParams }: { searchParams: { status?: string; type?: string } }) {
  const status = REQUEST_STATUSES.includes(searchParams.status as RequestStatus) ? searchParams.status : undefined;
  const type = REQUEST_TYPES.includes(searchParams.type as RequestType) ? searchParams.type : undefined;
  const requests = await prisma.parentRequest.findMany({
    where: { ...(status ? { status } : { status: { in: ['OPEN', 'IN_PROGRESS'] } }), ...(type && { type }) },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  const [parents, students, classes] = await Promise.all([
    prisma.parent.findMany({ where: { id: { in: requests.map((r) => r.parentId) } }, select: { id: true, name: true, email: true, phone: true } }),
    prisma.user.findMany({ where: { id: { in: requests.map((r) => r.studentId) } }, select: { id: true, name: true } }),
    prisma.class.findMany({ where: { id: { in: requests.flatMap((r) => (r.classId ? [r.classId] : [])) } }, select: { id: true, scheduledAt: true, batchId: true, batch: { select: { name: true } } } }),
  ]);
  const parentOf = new Map(parents.map((p) => [p.id, p]));
  const studentName = new Map(students.map((s) => [s.id, s.name]));
  const classOf = new Map(classes.map((c) => [c.id, c]));
  const href = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries({ status, type, ...patch }).filter((e): e is [string, string] => !!e[1]));
    return `/admin/requests${p.size ? `?${p}` : ''}`;
  };
  const control = 'h-9 rounded border border-line bg-surface px-2 text-sm text-ink focus:border-primary-500 focus:outline-none';

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Requests" description="From the parent portal. Your reply shows to the parent there. Open and in-progress requests are shown unless you pick a status." />
      <nav className="flex flex-wrap gap-2" aria-label="Filter">
        {REQUEST_STATUSES.map((s) => (
          <Link key={s} href={href({ status: status === s ? undefined : s })} className={buttonVariants({ size: 'sm', variant: status === s ? 'primary' : 'secondary' })}>
            {STATUS_TEXT[s]}
          </Link>
        ))}
        <span className="mx-1 w-px bg-line" />
        {REQUEST_TYPES.map((t) => (
          <Link key={t} href={href({ type: type === t ? undefined : t })} className={buttonVariants({ size: 'sm', variant: type === t ? 'primary' : 'secondary' })}>
            {REQUEST_LABEL[t]}
          </Link>
        ))}
      </nav>
      {requests.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState icon={<ChatBubbleIcon className="h-8 w-8" />} title="No requests here" />
          </CardContent>
        </Card>
      ) : (
        requests.map((r) => {
          const parent = parentOf.get(r.parentId);
          const cls = r.classId ? classOf.get(r.classId) : undefined;
          return (
            <Card key={r.id} id={r.id} className="scroll-mt-20">
              <CardContent className="flex flex-col gap-2 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-semibold">
                    {REQUEST_LABEL[r.type as RequestType] ?? r.type} · {studentName.get(r.studentId) ?? 'Student'}
                  </span>
                  <span className="text-xs text-ink-subtle">{formatIst(r.createdAt)}</span>
                </div>
                <p className="text-ink-muted">
                  {parent ? `${parent.name} · ${parent.email}${parent.phone ? ` · ${parent.phone}` : ''}` : 'Parent removed'}
                </p>
                {cls && (
                  <p>
                    Class:{' '}
                    <Link href={`/admin/batches/${cls.batchId}#classes`} className="text-primary-600 hover:underline">
                      {formatIstDayLabel(cls.scheduledAt)}, {formatIstTime(cls.scheduledAt)} · {cls.batch.name}
                    </Link>
                  </p>
                )}
                {r.fromDate && (
                  <p>
                    Leave: {formatIstDay(r.fromDate)}
                    {r.toDate && ` – ${formatIstDay(r.toDate)}`}
                  </p>
                )}
                <p className="whitespace-pre-wrap">{r.message}</p>
                <form key={`${r.status}|${r.adminReply}`} action={updateRequest} className="flex flex-col gap-2 border-t border-line pt-3 sm:flex-row sm:items-start">
                  <input type="hidden" name="id" value={r.id} />
                  <select name="status" defaultValue={r.status} aria-label="Status" className={control}>
                    {REQUEST_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_TEXT[s]}
                      </option>
                    ))}
                  </select>
                  <textarea name="adminReply" rows={1} maxLength={2000} defaultValue={r.adminReply ?? ''} placeholder="Reply to the parent (they see it in the portal)" aria-label="Reply" className="flex-1 rounded border border-line px-2 py-1.5 text-sm" />
                  <button type="submit" className={buttonVariants({ size: 'sm', variant: 'secondary' })}>
                    Save
                  </button>
                </form>
              </CardContent>
            </Card>
          );
        })
      )}
    </div>
  );
}
