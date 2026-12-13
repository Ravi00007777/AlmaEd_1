import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/form';
import { Badge } from '@/components/ui/badge';
import { adminWorkspace, liveBatch } from '@/lib/workspace';

const roleName = { ADMIN: 'Admin', TEACHER: 'Teacher', STUDENT: 'Student' } as const;

// Admin search (⌘K anywhere in admin): students, teachers and batches by name, email or phone.
export default async function AdminSearchPage({ searchParams }: { searchParams: { q?: string } }) {
  const q = (searchParams.q ?? '').trim().slice(0, 80);
  const like = { contains: q, mode: 'insensitive' as const };
  const [people, batches] =
    q.length < 2
      ? [[], []]
      : await Promise.all([
          prisma.user.findMany({
            where: { OR: [{ name: like }, { email: like }, { phone: { contains: q } }, { parentPhone: { contains: q } }] },
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              role: true,
              batchMemberships: { where: { batch: liveBatch() }, select: { batch: { select: { id: true, name: true } } } },
              teachingBatches: { where: liveBatch(), select: { id: true, name: true } },
            },
            orderBy: { name: 'asc' },
            take: 30,
          }),
          prisma.batch.findMany({ where: { name: like, workspace: adminWorkspace() }, select: { id: true, name: true, archivedAt: true }, orderBy: { name: 'asc' }, take: 30 }),
        ]);

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <PageHeader title="Search" description="Students, teachers and batches by name, email or phone." />
      <form>
        <Input name="q" defaultValue={q} autoFocus placeholder="Type at least 2 letters and press Enter" className="w-full" />
      </form>
      {q.length >= 2 && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>People <span className="font-normal text-ink-subtle">({people.length})</span></CardTitle>
            </CardHeader>
            <CardContent>
              {people.length === 0 ? (
                <p className="text-sm text-ink-muted">No one found.</p>
              ) : (
                <ul className="flex flex-col divide-y divide-line text-sm">
                  {people.map((p) => {
                    const own = [...p.batchMemberships.map((m) => m.batch), ...p.teachingBatches];
                    return (
                      <li key={p.id} className="flex flex-col gap-1 py-2.5">
                        <span>
                          <span className="font-medium text-ink">{p.name}</span> <Badge>{roleName[p.role]}</Badge>{' '}
                          <span className="text-ink-muted">
                            · {p.email}
                            {p.phone && ` · ${p.phone}`}
                          </span>
                        </span>
                        {own.length > 0 && (
                          <span className="flex flex-wrap gap-x-3 text-xs">
                            {own.map((b) => (
                              <Link key={b.id} href={`/admin/batches/${b.id}`} className="text-primary-600 hover:underline">
                                {b.name}
                              </Link>
                            ))}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Batches <span className="font-normal text-ink-subtle">({batches.length})</span></CardTitle>
            </CardHeader>
            <CardContent>
              {batches.length === 0 ? (
                <p className="text-sm text-ink-muted">No batches found.</p>
              ) : (
                <ul className="flex flex-col divide-y divide-line text-sm">
                  {batches.map((b) => (
                    <li key={b.id} className="py-2.5">
                      <Link href={`/admin/batches/${b.id}`} className="font-medium text-ink hover:text-primary-600">
                        {b.name}
                      </Link>
                      {b.archivedAt && <span className="text-xs text-ink-subtle"> · archived</span>}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
