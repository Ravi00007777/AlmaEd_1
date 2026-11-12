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
        <h1 className="text-3xl font-bold tracking-tight">Courses</h1>
        {courses.length === 0 ? (
          <p className="mt-6 text-ink-muted">Courses are coming soon. Book a free demo class to get started.</p>
        ) : (
          <ul className="mt-8 grid gap-4 sm:grid-cols-2">
            {courses.map((c) => (
              <li key={c.id} className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-5">
                <h2 className="text-lg font-semibold">{c.title}</h2>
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
        )}
      </main>
    </div>
  );
}
