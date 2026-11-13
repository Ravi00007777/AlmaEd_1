import { prisma } from '@/lib/prisma';
import { deleteBatchPost, togglePin, votePoll } from '@/lib/batch-post-actions';
import { formatIstDayLabel, formatIstTime } from '@/lib/ist';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { BatchPostForm, PollForm } from '@/components/batch-post-form';

const linkButton = 'text-xs text-ink-subtle hover:text-ink';

/** The batch's discussion board: pinned posts first, then newest; replies under each. */
export async function BatchDiscussion({ batchId, userId, isTeacher }: { batchId: string; userId: string; isTeacher: boolean }) {
  const posts = await prisma.batchPost.findMany({
    where: { batchId, parentId: null },
    include: { author: { select: { name: true, role: true } }, poll: { include: { votes: { select: { userId: true, option: true } } } }, replies: { include: { author: { select: { name: true, role: true } } }, orderBy: { createdAt: 'asc' } } },
    orderBy: [{ pinned: 'desc' }, { createdAt: 'desc' }],
    take: 50,
  });
  const meta = (p: { id: string; authorId: string; createdAt: Date; author: { name: string; role: string } }) => (
    <span className="flex flex-wrap items-center gap-2 text-xs text-ink-subtle">
      <span className="font-medium text-ink">{p.author.name}</span>
      {p.author.role === 'TEACHER' && <Badge>Teacher</Badge>}
      {formatIstDayLabel(p.createdAt)}, {formatIstTime(p.createdAt)}
      {(isTeacher || p.authorId === userId) && (
        <form action={deleteBatchPost}>
          <input type="hidden" name="id" value={p.id} />
          <button type="submit" className={linkButton}>
            Delete
          </button>
        </form>
      )}
    </span>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Discussion</CardTitle>
        <CardDescription>For everyone in this batch. Keep contact details and fees off here.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <BatchPostForm batchId={batchId} />
        {isTeacher && <PollForm batchId={batchId} />}
        {posts.length > 0 && (
          <ul className="flex flex-col divide-y divide-line border-t border-line">
            {posts.map((p) => (
              <li key={p.id} className="flex flex-col gap-2 py-3 text-sm">
                <span className="flex items-center gap-2">
                  {meta(p)}
                  {p.pinned && <Badge variant="warning">Pinned</Badge>}
                  {isTeacher && (
                    <form action={togglePin}>
                      <input type="hidden" name="id" value={p.id} />
                      <button type="submit" className={linkButton}>
                        {p.pinned ? 'Unpin' : 'Pin'}
                      </button>
                    </form>
                  )}
                </span>
                <p className="whitespace-pre-line text-ink">{p.body}</p>
                {p.poll && <Poll poll={p.poll} userId={userId} showResults={isTeacher} />}
                <div className="ml-4 flex flex-col gap-2 border-l border-line pl-3">
                  {p.replies.map((r) => (
                    <div key={r.id} className="flex flex-col gap-0.5">
                      {meta(r)}
                      <p className="whitespace-pre-line text-ink">{r.body}</p>
                    </div>
                  ))}
                  <BatchPostForm batchId={batchId} parentId={p.id} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

/** Options to vote on; after voting (or for the teacher), each option's share. */
function Poll({ poll, userId, showResults }: { poll: { postId: string; options: unknown; votes: { userId: string; option: number }[] }; userId: string; showResults: boolean }) {
  const options = poll.options as string[];
  const mine = poll.votes.find((v) => v.userId === userId)?.option;
  const total = poll.votes.length;
  if (mine === undefined && !showResults) {
    return (
      <div className="flex flex-wrap gap-2">
        {options.map((o, i) => (
          <form key={i} action={votePoll}>
            <input type="hidden" name="postId" value={poll.postId} />
            <input type="hidden" name="option" value={i} />
            <button type="submit" className="rounded-full border border-line-strong px-3 py-1 text-sm text-ink hover:border-primary-500 hover:text-primary-600">
              {o}
            </button>
          </form>
        ))}
      </div>
    );
  }
  return (
    <ul className="flex flex-col gap-1.5">
      {options.map((o, i) => {
        const n = poll.votes.filter((v) => v.option === i).length;
        const pct = total ? Math.round((n / total) * 100) : 0;
        return (
          <li key={i} className="relative overflow-hidden rounded border border-line px-3 py-1.5">
            <span className="absolute inset-y-0 left-0 bg-primary-100" style={{ width: `${pct}%` }} aria-hidden />
            <span className="relative flex justify-between gap-3">
              <span className={mine === i ? 'font-medium text-ink' : 'text-ink'}>
                {o}
                {mine === i && ' · your vote'}
              </span>
              <span className="tabular-nums text-ink-muted">
                {pct}% ({n})
              </span>
            </span>
          </li>
        );
      })}
      <li className="text-xs text-ink-subtle">{total} vote{total === 1 ? '' : 's'}</li>
    </ul>
  );
}
