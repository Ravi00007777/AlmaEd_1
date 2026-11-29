import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { getInactiveUserIds } from '@/lib/user-status';
import { pointWeights, savePointWeights } from '@/lib/leaderboard-points';
import { ACTIVITY_LABELS } from '@/lib/leaderboard';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SubmitButton } from '@/components/form';
import { linkSiblings, unlinkSibling } from '@/lib/family-actions';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table';
import { EmptyState } from '@/components/ui/empty-state';
import { Avatar } from '@/components/ui/avatar';
import { buttonVariants } from '@/components/ui/button';
import { ChevronRightIcon, GraduationCapIcon, PlusIcon } from '@/components/ui/icons';
import { tableView, type TableParams } from '@/lib/table-view';
import { SortHead, TablePager, TableSearch } from '@/components/table-controls';

export default async function StudentsPage({ searchParams }: { searchParams: TableParams }) {
  const allStudents = await prisma.user.findMany({
    where: { role: 'STUDENT' },
    orderBy: { createdAt: 'desc' },
    include: { details: true, _count: { select: { batchMemberships: { where: { batch: { archivedAt: null } } } } } },
  });

  const inactiveIds = await getInactiveUserIds(allStudents.map((s) => s.id));
  const students = allStudents.filter((s) => !inactiveIds.has(s.id));
  // Families: siblings linked so each child's login shows the others (student Family page).
  const name = new Map(allStudents.map((s) => [s.id, s.name]));
  const families = Object.values(
    Object.groupBy(await prisma.familyMember.findMany({ orderBy: { createdAt: 'asc' } }), (m) => m.familyId),
  ).map((ms) => ms!.filter((m) => name.has(m.studentId)));
  const sorted = [...students].sort((a, b) => a.name.localeCompare(b.name));
  const weights = await pointWeights();
  // Search, a batch filter, sortable columns and pages (lib/table-view.ts); newest first by default.
  const path = '/admin/students';
  const inBatch = (s: (typeof students)[number]) => s._count.batchMemberships > 0;
  const view = tableView(
    students.filter((s) => !searchParams.batch || (searchParams.batch === 'yes') === inBatch(s)),
    searchParams,
    {
      search: (s) => [s.name, s.email, ...s.altEmails, s.phone, s.parentPhone, s.waTag].filter(Boolean).join(' '),
      sorts: { name: (s) => s.name.trim().toLowerCase(), email: (s) => s.email, batches: (s) => s._count.batchMemberships, added: (s) => s.createdAt.getTime() },
      sort: 'added',
      dir: 'desc',
    },
  );

  return (
    <div>
      <PageHeader
        title="Students"
        description="Added by admin only. Assign them to a batch from the batch page."
        action={
          <div className="flex flex-wrap gap-2">
            <a href="/admin/students/export" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
              Download CSV
            </a>
            <Link href="/admin/students/new" className={buttonVariants({ size: 'sm' })}>
              <PlusIcon className="h-4 w-4" />
              Add student
            </Link>
          </div>
        }
      />
      <Card>
        <div className="p-4 sm:p-6">
          {students.length === 0 ? (
            <EmptyState
              icon={<GraduationCapIcon className="h-8 w-8" />}
              title="No students yet"
              description="Add a student to get started."
            />
          ) : (
            <>
              <TableSearch
                path={path}
                params={searchParams}
                placeholder="Search name, email, number or tag"
                filters={[{ name: 'batch', label: 'Batch', options: [['yes', 'In a batch'], ['no', 'No batch']] }]}
              />
              <Table>
                <TableHeader>
                  <TableRow>
                    <SortHead label="Name" col="name" path={path} params={searchParams} view={view} />
                    <SortHead label="Email" col="email" path={path} params={searchParams} view={view} />
                    <TableHead>WhatsApp</TableHead>
                    <TableHead>Parent number</TableHead>
                    <TableHead>Tag</TableHead>
                    <SortHead label="Batches" col="batches" path={path} params={searchParams} view={view} />
                    <SortHead label="Added" col="added" path={path} params={searchParams} view={view} />
                    <TableHead>
                      <span className="sr-only">Open</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {view.total === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} className="py-8 text-center text-ink-subtle">
                        No students match.
                      </TableCell>
                    </TableRow>
                  )}
                  {view.rows.map((student) => (
                    <TableRow key={student.id}>
                      <TableCell>
                        <Link href={`/admin/students/${student.id}`} title={student.name} className="flex max-w-[16rem] items-center gap-3 font-medium text-ink hover:text-primary-600">
                          <Avatar name={student.name} image={student.image} />
                          <span className="truncate">{student.name}</span>
                        </Link>
                      </TableCell>
                      <TableCell>
                        {student.email}
                        {student.altEmails.length > 0 && <span className="text-ink-subtle"> +{student.altEmails.length}</span>}
                      </TableCell>
                      <TableCell>{student.phone ?? '—'}</TableCell>
                      <TableCell>{student.parentPhone ?? '—'}</TableCell>
                      <TableCell className="font-mono text-xs font-medium text-ink-muted">{student.waTag ? `#${student.waTag}` : '—'}</TableCell>
                      <TableCell>{student._count.batchMemberships}</TableCell>
                      <TableCell className="tabular-nums">{student.createdAt.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' })}</TableCell>
                      <TableCell className="text-right">
                        <Link href={`/admin/students/${student.id}`} aria-label={`Open ${student.name}`} className="inline-flex text-ink-subtle hover:text-ink">
                          <ChevronRightIcon className="h-4 w-4" />
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <TablePager path={path} params={searchParams} view={view} />
            </>
          )}
        </div>
      </Card>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Leaderboard points</CardTitle>
          <CardDescription>What each activity is worth on students’ leaderboard. 0 leaves it out; levels go by the total.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={savePointWeights} className="flex flex-wrap items-end gap-3 text-sm">
            {(Object.keys(ACTIVITY_LABELS) as (keyof typeof ACTIVITY_LABELS)[]).map((k) => (
              <label key={k} className="flex flex-col gap-1">
                {ACTIVITY_LABELS[k]}
                <input
                  name={k}
                  type="number"
                  min={0}
                  max={50}
                  defaultValue={weights[k]}
                  className="h-9 w-24 rounded-md border border-line-strong bg-surface px-2 text-ink focus:border-primary-500 focus:outline-none"
                />
              </label>
            ))}
            <SubmitButton>Save</SubmitButton>
          </form>
        </CardContent>
      </Card>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Families</CardTitle>
          <CardDescription>Link brothers and sisters: each child’s login then shows the others’ classes and fees on a Family page.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 text-sm">
          <form action={linkSiblings} className="flex flex-wrap items-end gap-3">
            {(['a', 'b'] as const).map((k) => (
              <label key={k} className="flex flex-col gap-1">
                {k === 'a' ? 'Student' : 'Sibling'}
                <Select name={k} required defaultValue="">
                  <option value="" disabled>
                    Select
                  </option>
                  {sorted.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </label>
            ))}
            <SubmitButton>Link</SubmitButton>
          </form>
          {families.filter((f) => f.length > 0).map((f) => (
            <div key={f[0].familyId} className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
              {f.map((m) => (
                <form key={m.studentId} action={unlinkSibling} className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1">
                  <input type="hidden" name="studentId" value={m.studentId} />
                  <span className="text-ink">{name.get(m.studentId)}</span>
                  <button type="submit" aria-label={`Unlink ${name.get(m.studentId)}`} className="text-ink-subtle hover:text-danger">
                    ×
                  </button>
                </form>
              ))}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
