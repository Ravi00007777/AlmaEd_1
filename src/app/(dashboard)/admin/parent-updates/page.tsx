import { notFound } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { buttonVariants } from '@/components/ui/button';
import { ChatBubbleIcon } from '@/components/ui/icons';
import { UPDATE_STATUS, weekLabel } from '@/lib/parent-update';
import { approveAndSend, draftWeek, lastWeek, saveUpdate } from './actions';

// Admin → Parent updates: last week's progress message for each student's parents. A mentor reads
// and edits each draft, then Approve & send: the WhatsApp relay posts it in the student's group
// (where the parent is) within a minute. Nothing is sent without that tap.
export default async function ParentUpdatesPage() {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') notFound();
  const week = await lastWeek();
  const rows = await prisma.aiClassSummary
    .findMany({ where: { weekStart: week }, orderBy: { createdAt: 'asc' }, select: { id: true, studentId: true, text: true, status: true, approvedAt: true } })
    .catch(() => []);
  const [students, groups] = await Promise.all([
    prisma.user.findMany({ where: { id: { in: rows.map((r) => r.studentId) } }, select: { id: true, name: true } }),
    prisma.waConversation.findMany({ where: { studentId: { in: rows.map((r) => r.studentId) }, studentGroupJid: { not: null }, removeGroup: false }, select: { studentId: true } }),
  ]);
  const name = new Map(students.map((s) => [s.id, s.name]));
  const hasGroup = new Set(groups.map((g) => g.studentId));
  const sent = rows.filter((r) => r.status === UPDATE_STATUS.sent).length;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Parent updates"
        description={`Last week's progress message for each student's parents (${weekLabel(week)}). Read and edit each one, then Approve & send: it goes to the student's WhatsApp group within a minute.`}
        action={
          <form action={draftWeek}>
            <button className={buttonVariants({ size: 'sm' })}>{rows.length ? 'Draft for new students' : "Draft last week's updates"}</button>
          </form>
        }
      />
      {rows.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState icon={<ChatBubbleIcon className="h-8 w-8" />} title="No updates drafted for last week yet" description="Draft them from the numbers: live classes, AI games, doubts and the Fractions check." />
          </CardContent>
        </Card>
      ) : (
        <>
          <p className="text-sm text-ink-muted">
            {sent} of {rows.length} sent.
          </p>
          {rows.map((r) => {
            const locked = r.status === UPDATE_STATUS.send || r.status === UPDATE_STATUS.sending || r.status === UPDATE_STATUS.sent;
            return (
              <Card key={r.id}>
                <CardContent className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-ink">{name.get(r.studentId) ?? 'Student'}</p>
                    {r.status === UPDATE_STATUS.sent ? (
                      <Badge variant="success">Sent</Badge>
                    ) : r.status === UPDATE_STATUS.send || r.status === UPDATE_STATUS.sending ? (
                      <Badge variant="info">Sending…</Badge>
                    ) : r.status === 'failed' ? (
                      <Badge variant="danger">Not sent: no WhatsApp group</Badge>
                    ) : !hasGroup.has(r.studentId) ? (
                      <Badge variant="warning">No WhatsApp group yet</Badge>
                    ) : (
                      <Badge>Draft</Badge>
                    )}
                  </div>
                  <form className="flex flex-col gap-2">
                    <input type="hidden" name="id" value={r.id} />
                    <textarea
                      name="text"
                      defaultValue={r.text}
                      rows={Math.min(10, r.text.split('\n').length + 1)}
                      readOnly={locked}
                      aria-label={`Message for ${name.get(r.studentId) ?? 'the student'}'s parents`}
                      className="rounded-md border border-line p-3 font-sans text-sm text-ink read-only:bg-canvas"
                    />
                    {!locked && (
                      <div className="flex flex-wrap gap-2">
                        <button formAction={approveAndSend} className={buttonVariants({ size: 'sm' })} disabled={!hasGroup.has(r.studentId)}>
                          Approve &amp; send
                        </button>
                        <button formAction={saveUpdate} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
                          Save draft
                        </button>
                      </div>
                    )}
                  </form>
                </CardContent>
              </Card>
            );
          })}
        </>
      )}
    </div>
  );
}
