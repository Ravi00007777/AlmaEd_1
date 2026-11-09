import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { requireParent } from '@/lib/parent-session';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ChevronLeftIcon } from '@/components/ui/icons';
import { formatIst, formatIstDayLabel, formatIstTime } from '@/lib/ist';
import { REQUEST_LABEL, STATUS_TEXT, type RequestStatus, type RequestType } from '@/lib/requests';
import { RequestForm } from './form';

// Reschedule, leave, a question or a mentor change: sent to AlmaED, answered here.
export default async function ParentRequests({ searchParams }: { searchParams: { type?: string } }) {
  const parent = await requireParent();
  const [kids, classes, requests] = await Promise.all([
    prisma.user.findMany({ where: { id: { in: parent.childIds } }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.batchStudent.findMany({
      where: { studentId: { in: parent.childIds }, batch: { archivedAt: null } },
      select: { studentId: true, batch: { select: { name: true, classes: { where: { status: 'SCHEDULED', scheduledAt: { gte: new Date() } }, orderBy: { scheduledAt: 'asc' }, take: 10, select: { id: true, scheduledAt: true } } } } },
    }),
    prisma.parentRequest.findMany({ where: { parentId: parent.id }, orderBy: { createdAt: 'desc' }, take: 30 }),
  ]);
  const kidName = new Map(kids.map((k) => [k.id, k.name.split(/\s+/)[0]]));
  return (
    <div className="flex flex-col gap-4">
      <Link href="/parent" className="inline-flex items-center gap-1 self-start text-sm text-ink-subtle hover:text-ink">
        <ChevronLeftIcon className="h-4 w-4" /> Home
      </Link>
      <Card>
        <CardHeader>
          <CardTitle>Ask us</CardTitle>
        </CardHeader>
        <CardContent>
          {kids.length === 0 ? (
            <p className="text-sm text-ink-muted">No child is linked to your account yet.</p>
          ) : (
            <RequestForm
              kids={kids}
              initialType={searchParams.type}
              classes={classes.flatMap((m) => m.batch.classes.map((c) => ({ id: c.id, studentId: m.studentId, label: `${formatIstDayLabel(c.scheduledAt)}, ${formatIstTime(c.scheduledAt)} · ${m.batch.name}` })))}
            />
          )}
        </CardContent>
      </Card>
      {requests.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Your requests</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col divide-y divide-line">
              {requests.map((r) => (
                <li key={r.id} className="flex flex-col gap-1 py-3 text-sm">
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="font-medium">
                      {REQUEST_LABEL[r.type as RequestType] ?? r.type} · {kidName.get(r.studentId)}
                    </span>
                    <span className={r.status === 'RESOLVED' ? 'text-success' : r.status === 'DECLINED' ? 'text-danger' : 'text-warning'}>{STATUS_TEXT[r.status as RequestStatus] ?? r.status}</span>
                  </div>
                  <p className="whitespace-pre-wrap text-ink-muted">{r.message}</p>
                  {r.adminReply && <p className="rounded bg-canvas p-2 text-ink">AlmaED: {r.adminReply}</p>}
                  <p className="text-xs text-ink-subtle">{formatIst(r.createdAt)}</p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
