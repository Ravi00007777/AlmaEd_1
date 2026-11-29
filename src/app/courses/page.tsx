import type { Metadata } from 'next';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { formatRupees } from '@/lib/upi';
import { Logo } from '@/components/ui/logo';
import { buttonVariants } from '@/components/ui/button';

export const metadata: Metadata = { title: 'Courses · AlmaEd' };
export const dynamic = 'force-dynamic';

// Public catalog: admin's published courses. A price shows only when admin set one.
export default async function CoursesPage() {
  const courses = await prisma.course.findMany({ where: { published: true }, include: { _count: { select: { lessons: true } } }, orderBy: { createdAt: 'desc' } });
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link href="/" aria-label="AlmaEd home">
            <Logo className="text-xl" />
          </Link>
          <Link href="/book" className={buttonVariants({ size: 'md' })}>
            Book a free demo
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">Courses</h1>
        {courses.length === 0 ? (
          <p className="mt-6 text-ink-muted">Courses are coming soon. Book a free demo class to get started.</p>
        ) : (
          // Bundles first (each a heading with its courses and a total), then courses on their own.
          [...new Set(courses.map((c) => c.bundle ?? ''))]
            .sort((a, b) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b)))
            .map((bundle) => {
              const list = courses.filter((c) => (c.bundle ?? '') === bundle);
              const total = list.every((c) => c.price) ? list.reduce((n, c) => n + c.price!, 0) : null;
              return (
                <section key={bundle || 'single'} className="mt-8">
                  {bundle && (
                    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                      <h2 className="text-xl font-semibold">{bundle}</h2>
                      <p className="text-sm text-ink-subtle">
                        {list.length} courses{total && list.length > 1 ? ` · ${formatRupees(total)} together` : ''}
                      </p>
                    </div>
                  )}
                  <ul className="grid gap-4 sm:grid-cols-2">
                    {list.map((c) => (
                      <li key={c.id} className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-5">
                        <h3 className="text-lg font-semibold">{c.title}</h3>
                        {c.description && <p className="whitespace-pre-line text-sm text-ink-muted">{c.description}</p>}
                        <p className="mt-auto text-sm text-ink-subtle">
                          {c._count.lessons} lessons{c.price ? ` · ${formatRupees(c.price)}` : ''}
                        </p>
                        <Link href="/book" className={buttonVariants({ variant: 'secondary', size: 'sm', className: 'self-start' })}>
                          Book a free demo
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })
        )}
      </main>
    </div>
  );
}
