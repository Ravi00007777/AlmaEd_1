import { prisma } from '@/lib/prisma';
import { formatIstDay } from '@/lib/ist';
import type { KeyItem } from '@/lib/omr';
import { createOmrTest, deleteOmrTest } from '@/lib/omr-actions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select, SubmitButton } from '@/components/form';
import { buttonVariants } from '@/components/ui/button';

type Batch = { id: string; name: string; students: { student: { id: string; name: string } }[] };

/** Teacher → Quizzes: post an OMR test (paper link + answer key + timer), and each one's marks. */
export async function OmrTeacher({ batches, locked }: { batches: Batch[]; locked: boolean }) {
  const tests = await prisma.omrTest.findMany({
    where: { batchId: { in: batches.map((b) => b.id) } },
    include: { attempts: { select: { studentId: true, score: true, total: true, late: true, submittedAt: true } } },
    orderBy: { createdAt: 'desc' },
  });
  const batchOf = new Map(batches.map((b) => [b.id, b]));

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>New OMR test</CardTitle>
          <CardDescription>
            For a printed or PDF question paper: share it as a link (Google Drive “Anyone with the link”), type the answer key in order, and students fill a bubble sheet against
            the timer. Answers: a letter (<code>B</code>), several letters for more than one correct (<code>AC</code>), or a number (<code>12.5</code>).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {locked ? (
            <p className="text-sm text-ink-muted">Quizzes are switched off by admin.</p>
          ) : batches.length === 0 ? (
            <p className="text-sm text-ink-muted">You have no batches yet.</p>
          ) : (
            <form action={createOmrTest} className="flex flex-col gap-3 text-sm">
              <div className="flex flex-wrap gap-3">
                <label className="flex flex-col gap-1">
                  Batch
                  <Select name="batchId" required>
                    {batches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </Select>
                </label>
                <label className="flex min-w-60 flex-1 flex-col gap-1">
                  Title
                  <Input name="title" required maxLength={120} placeholder="e.g. Physics mock test 3" />
                </label>
              </div>
              <label className="flex flex-col gap-1">
                Question paper link
                <Input name="paperUrl" type="url" required placeholder="https://drive.google.com/…" />
              </label>
              <div className="flex flex-wrap gap-3">
                <label className="flex flex-col gap-1">
                  Minutes
                  <Input name="minutes" type="number" min={1} max={300} required defaultValue={60} className="w-24" />
                </label>
                <label className="flex flex-col gap-1">
                  Marks if right
                  <Input name="plus" type="number" min={1} max={20} required defaultValue={4} className="w-24" />
                </label>
                <label className="flex flex-col gap-1">
                  Minus if wrong
                  <Input name="minus" type="number" min={0} max={20} required defaultValue={1} className="w-24" />
                </label>
              </div>
              <label className="flex flex-col gap-1">
                Answer key, in question order
                <textarea
                  name="key"
                  required
                  rows={3}
                  placeholder="A C BD 12.5 B …"
                  className="rounded border border-line bg-surface px-3 py-2 font-mono text-sm text-ink focus:border-primary-500 focus:outline-none placeholder:text-ink-subtle"
                />
              </label>
              <p className="text-xs text-ink-subtle">Number answers never lose marks, as in JEE.</p>
              <div>
                <SubmitButton>Post OMR test</SubmitButton>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {tests.map((t) => {
        const b = batchOf.get(t.batchId);
        const done = new Map(t.attempts.map((a) => [a.studentId, a]));
        return (
          <Card key={t.id}>
            <CardHeader>
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <CardTitle>{t.title}</CardTitle>
                  <CardDescription>
                    OMR · {b?.name} · {(t.key as unknown as KeyItem[]).length} questions · {t.minutes} min · +{t.plus}/−{t.minus} · posted {formatIstDay(t.createdAt)} ·{' '}
                    <a href={t.paperUrl} target="_blank" rel="noreferrer" className="text-primary-600 hover:underline">
                      paper
                    </a>
                  </CardDescription>
                </div>
                {!locked && t.attempts.length === 0 && (
                  <form action={deleteOmrTest}>
                    <input type="hidden" name="id" value={t.id} />
                    <button type="submit" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                      Delete
                    </button>
                  </form>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-wrap gap-2 text-sm">
                {b?.students.map(({ student }) => {
                  const a = done.get(student.id);
                  return (
                    <li key={student.id} className="rounded-md border border-line px-2.5 py-1">
                      <span className="text-ink">{student.name}</span>{' '}
                      <span className="tabular-nums text-ink-muted">
                        {a?.submittedAt ? `${a.score}/${a.total}${a.late ? ' (late)' : ''}` : a ? 'writing' : 'not yet'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        );
      })}
    </>
  );
}
