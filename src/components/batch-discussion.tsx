import { prisma } from '@/lib/prisma';
import { deleteBatchPost, togglePin } from '@/lib/batch-post-actions';
import { formatIstDayLabel, formatIstTime } from '@/lib/ist';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { BatchPostForm } from '@/components/batch-post-form';

const linkButton = 'text-xs text-ink-subtle hover:text-ink';

/** The batch's discussion board: pinned posts first, then newest; replies under each. */
export async function BatchDiscussion({ batchId, userId, isTeacher }: { batchId: string; userId: string; isTeacher: boolean }) {
  const posts = await prisma.batchPost.findMany({
    where: { batchId, parentId: null },
    include: { author: { select: { name: true, role: true } }, replies: { include: { author: { select: { name: true, role: true } } }, orderBy: { createdAt: 'asc' } } },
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
