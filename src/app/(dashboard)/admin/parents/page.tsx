import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { buttonVariants } from '@/components/ui/button';
import { UsersIcon } from '@/components/ui/icons';
import { linkChild, sendParentLink, unlinkChild } from './actions';
import { NewParentForm } from './form';

// Admin → Parents: parent portal accounts (not Users) and the children linked to each.
export default async function ParentsPage() {
  const [parents, students] = await Promise.all([
    prisma.parent.findMany({ include: { children: true }, orderBy: { createdAt: 'desc' } }),
    prisma.user.findMany({ where: { role: 'STUDENT', isActive: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
  ]);
  const name = new Map(students.map((s) => [s.id, s.name]));
  const control = 'h-8 rounded border border-line bg-surface px-2 text-xs text-ink focus:border-primary-500 focus:outline-none';

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Parents" description="Parent portal accounts. A parent signs in at /parent with an emailed link and sees each linked child." />
      <Card>
        <CardHeader>
          <CardTitle>Add a parent</CardTitle>
          <CardDescription>Link all their children here, so siblings show in one place.</CardDescription>
        </CardHeader>
        <CardContent>
          <NewParentForm students={students} />
        </CardContent>
      </Card>
      {parents.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState icon={<UsersIcon className="h-8 w-8" />} title="No parents yet" />
          </CardContent>
        </Card>
      ) : (
        parents.map((p) => (
          <Card key={p.id}>
            <CardContent className="flex flex-col gap-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-ink">{p.name}</p>
                  <p className="text-sm text-ink-subtle">
                    {p.email}
                    {p.phone && ` · ${p.phone}`}
                  </p>
                </div>
                <form action={sendParentLink}>
                  <input type="hidden" name="parentId" value={p.id} />
                  <button type="submit" className={buttonVariants({ size: 'sm', variant: 'secondary' })}>
                    Email sign-in link
                  </button>
                </form>
              </div>
              <ul className="flex flex-wrap gap-2">
                {p.children.map((c) => (
                  <li key={c.studentId} className="flex items-center gap-2 rounded-full border border-line px-3 py-1 text-sm">
                    {name.get(c.studentId) ?? 'Removed student'}
                    <form action={unlinkChild}>
                      <input type="hidden" name="parentId" value={p.id} />
                      <input type="hidden" name="studentId" value={c.studentId} />
                      <button type="submit" aria-label="Unlink" className="text-ink-subtle hover:text-danger">
                        ×
                      </button>
                    </form>
                  </li>
                ))}
                {p.children.length === 0 && <li className="text-sm text-ink-subtle">No children linked</li>}
              </ul>
              <form action={linkChild} className="flex items-center gap-2">
                <input type="hidden" name="parentId" value={p.id} />
                <select name="studentId" required defaultValue="" aria-label="Child to link" className={control}>
                  <option value="" disabled>
                    Link a child…
                  </option>
                  {students
                    .filter((s) => !p.children.some((c) => c.studentId === s.id))
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                </select>
                <button type="submit" className={buttonVariants({ size: 'sm', variant: 'ghost' })}>
                  Link
                </button>
              </form>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
