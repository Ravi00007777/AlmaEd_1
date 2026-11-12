import { prisma } from '@/lib/prisma';
import { markHomework } from '@/lib/homework-actions';
import { formatIst } from '@/lib/ist';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input, SubmitButton } from '@/components/form';
import { HomeworkSubmitForm } from '@/components/homework-submit-form';

const fileLink = (url: string | null) =>
  url && (
    <a href={url} target="_blank" rel="noreferrer" className="text-primary-600 underline">
      Attached file
    </a>
  );

/** Student: their batch's assignments, to submit, and the marks once the teacher has marked them. */
export async function StudentHomeworkCard({ batchId, studentId }: { batchId: string; studentId: string }) {
  const items = await prisma.resource.findMany({
    where: { batchId, type: 'ASSIGNMENT' },
    select: { id: true, title: true, dueAt: true, fileUrl: true, submissions: { where: { studentId } } },
    orderBy: { createdAt: 'desc' },
    take: 20,
  });
  if (items.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Homework</CardTitle>
        <CardDescription>Submit your answer to each assignment. You can change it until your teacher marks it.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col divide-y divide-line text-sm">
          {items.map((r) => {
            const s = r.submissions[0];
            return (
              <li key={r.id} className="flex flex-col gap-2 py-3">
                <span className="flex flex-wrap items-center gap-2">
                  <a href={r.fileUrl} target="_blank" rel="noreferrer" className="font-medium text-ink hover:text-primary-600">
                    {r.title}
                  </a>
                  {r.dueAt && <span className="text-xs text-ink-subtle">due {formatIst(r.dueAt)}</span>}
                  {s?.markedAt ? (
                    <Badge variant="success">
                      {s.marks}/{s.maxMarks}
                    </Badge>
                  ) : s ? (
                    <Badge>Submitted</Badge>
                  ) : null}
                </span>
                {s?.markedAt ? (
                  <div className="flex flex-col gap-1 text-ink-muted">
                    {s.answer && <p className="whitespace-pre-line">{s.answer}</p>}
                    {fileLink(s.fileUrl)}
                    {s.comment && (
                      <p>
                        <span className="text-ink-subtle">Teacher: </span>
                        <span className="text-ink">{s.comment}</span>
                      </p>
                    )}
                  </div>
                ) : (
                  <>
                    {s?.fileUrl && <span className="text-xs">{fileLink(s.fileUrl)} (attach a new one to replace it)</span>}
                    <HomeworkSubmitForm resourceId={r.id} answer={s ? (s.answer ?? '') : null} />
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}

/** Teacher: each assignment's submissions, to mark. */
export async function TeacherHomeworkCard({ batchId }: { batchId: string }) {
  const [items, members] = await Promise.all([
    prisma.resource.findMany({
      where: { batchId, type: 'ASSIGNMENT' },
      select: { id: true, title: true, submissions: { include: { student: { select: { name: true } } }, orderBy: { submittedAt: 'asc' } } },
      orderBy: { createdAt: 'desc' },
      take: 10,
    }),
    prisma.batchStudent.count({ where: { batchId } }),
  ]);
  if (items.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Homework submissions</CardTitle>
        <CardDescription>Give marks and a comment; the student sees them on their batch page.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {items.map((r) => (
          <div key={r.id} className="flex flex-col gap-2 border-t border-line pt-3 text-sm first:border-0 first:pt-0">
            <p className="font-medium text-ink">
              {r.title}{' '}
              <span className="font-normal text-ink-subtle">
                · {r.submissions.length} of {members} submitted
              </span>
            </p>
            {r.submissions.map((s) => (
              <div key={s.id} className="ml-3 flex flex-col gap-1 border-l border-line pl-3">
                <span className="flex items-center gap-2">
                  <span className="font-medium text-ink">{s.student.name}</span>
                  <span className="text-xs text-ink-subtle">{formatIst(s.submittedAt)}</span>
                  {s.markedAt && (
                    <Badge variant="success">
                      {s.marks}/{s.maxMarks}
                    </Badge>
                  )}
                </span>
                {s.answer && <p className="whitespace-pre-line text-ink-muted">{s.answer}</p>}
                {fileLink(s.fileUrl)}
                <form action={markHomework} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="id" value={s.id} />
                  <Input name="marks" type="number" min={0} max={1000} required defaultValue={s.marks ?? ''} className="w-20" aria-label="Marks" />
                  <span className="text-ink-subtle">out of</span>
                  <Input name="maxMarks" type="number" min={1} max={1000} required defaultValue={s.maxMarks ?? 10} className="w-20" aria-label="Out of" />
                  <Input name="comment" maxLength={1000} defaultValue={s.comment ?? ''} placeholder="Comment" className="min-w-40 flex-1" />
                  <SubmitButton>{s.markedAt ? 'Update' : 'Mark'}</SubmitButton>
                </form>
              </div>
            ))}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
