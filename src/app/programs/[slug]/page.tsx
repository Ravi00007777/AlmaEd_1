import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Logo } from '@/components/ui/logo';
import { buttonVariants } from '@/components/ui/button';
import { CheckIcon } from '@/components/ui/icons';
import { PROGRAMS, bookHref, programBySlug } from '@/config/programs';

// One page per class group and program, all from src/config/programs.ts.
export const dynamicParams = false;
export const generateStaticParams = () => PROGRAMS.map((p) => ({ slug: p.slug }));

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const p = programBySlug(params.slug);
  if (!p) return {};
  return {
    title: p.title,
    description: p.description,
    alternates: { canonical: `/programs/${p.slug}` },
    openGraph: { title: `${p.title} | AlmaED`, description: p.description, url: `/programs/${p.slug}` },
  };
}

export default function ProgramPage({ params }: { params: { slug: string } }) {
  const p = programBySlug(params.slug);
  if (!p) notFound();
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link href="/" aria-label="AlmaEd home">
            <Logo className="text-xl" />
          </Link>
          <Link href={bookHref(p)} className={buttonVariants({ size: 'md' })}>
            Book a FREE Demo
          </Link>
        </div>
      </header>
      <main className="mx-auto flex max-w-4xl flex-col gap-10 px-4 py-12 sm:px-6">
        <section className="flex flex-col items-start gap-4">
          <p className="text-sm font-semibold uppercase tracking-wider text-primary-600">{p.name}</p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{p.title}</h1>
          <p className="max-w-2xl text-lg leading-relaxed text-ink-muted">{p.intro}</p>
          <p className="text-sm text-ink-muted">
            Live, 1-on-1, online · Mentors from IIT, NIT &amp; AIIMS · {p.subjects.join(', ')}
            {p.boards.length > 0 && ` · ${p.boards.join(', ')}`}
          </p>
          <Link href={bookHref(p)} className={buttonVariants({ size: 'lg' })}>
            Book a FREE Demo
          </Link>
        </section>
        <section className="rounded-xl border border-line bg-surface p-6">
          <h2 className="text-xl font-semibold">What we focus on</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {p.focus.map((f) => (
              <li key={f} className="flex items-start gap-3 text-sm">
                <CheckIcon className="mt-0.5 h-4 w-4 flex-none text-success" />
                {f}
              </li>
            ))}
          </ul>
        </section>
        <nav aria-label="Other programs" className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold text-ink-muted">Other classes and programs</h2>
          <ul className="flex flex-wrap gap-2">
            {PROGRAMS.filter((o) => o.slug !== p.slug).map((o) => (
              <li key={o.slug}>
                <Link href={`/programs/${o.slug}`} className="inline-block rounded-full border border-line bg-surface px-3 py-1 text-sm text-ink-muted hover:text-ink">
                  {o.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </main>
    </div>
  );
}
