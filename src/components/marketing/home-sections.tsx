import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { Reveal } from '@/components/landing/reveal';
import { FAQ, MENTORS, TESTIMONIALS, TRUST_STATS } from '@/config/site';
import { PROGRAMS } from '@/config/programs';

// The marketing parts of the home page (docs/ROADMAP.md, Phase 1 item 1), all from src/config/site.ts.

export const BOOK_HREF = '/book';

export function TrustStrip() {
  return (
    <section aria-label="AlmaED in numbers" className="border-y border-line bg-surface">
      <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-8 sm:grid-cols-4 sm:px-6">
        {TRUST_STATS.map((s) => (
          <div key={s.label} className="text-center">
            <dt className="text-xs text-ink-muted">{s.label}</dt>
            <dd className="order-first text-2xl font-bold tracking-tight text-primary-600 sm:text-3xl">{s.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const STEPS = [
  { title: 'Book a free demo', body: 'Tell us your child’s class, board and goal. It takes a minute.' },
  { title: 'Meet your mentor', body: 'We understand where your child is today and match the right mentor.' },
  { title: 'Learn 1-on-1, live', body: 'Classes at a time that suits you, with practice and tests every week.' },
  { title: 'See the progress', body: 'Attendance, scores and a monthly report on your dashboard.' },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <Reveal className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-wider text-primary-600">How it works</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">From first call to real progress</h2>
        </Reveal>
        <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rounded-xl border border-line bg-surface p-5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-600 text-sm font-bold text-white">{i + 1}</span>
              <h3 className="mt-3 font-semibold text-ink">{s.title}</h3>
              <p className="mt-1 text-sm text-ink-muted">{s.body}</p>
            </li>
          ))}
        </ol>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href={BOOK_HREF} className={buttonVariants({ size: 'lg' })}>
            Book a FREE Demo
          </Link>
          <Link href="/diagnostic" className={buttonVariants({ size: 'lg', variant: 'secondary' })}>
            Take the free diagnostic test
          </Link>
        </div>
      </div>
    </section>
  );
}

/** First name, college and subjects only (see MENTORS). Hidden until the owner adds mentors. */
export function Mentors() {
  if (MENTORS.length === 0) return null;
  return (
    <section id="mentors" className="scroll-mt-20">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">Meet some of our mentors</h2>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {MENTORS.map((m) => (
            <li key={`${m.firstName}-${m.college}`} className="rounded-xl border border-line bg-surface p-5">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-50 text-lg font-bold text-primary-700">{m.firstName[0]}</span>
              <p className="mt-3 font-semibold text-ink">{m.firstName}</p>
              <p className="text-sm text-ink-muted">{m.college}</p>
              <p className="mt-2 text-xs text-ink-subtle">{m.subjects.join(' · ')}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Real testimonials only. Hidden until the owner adds some. */
export function Testimonials() {
  if (TESTIMONIALS.length === 0) return null;
  return (
    <section id="testimonials" className="scroll-mt-20 border-y border-line bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">What parents say</h2>
        <ul className="mt-8 grid gap-4 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <li key={t.name + t.quote.slice(0, 20)}>
              <figure className="h-full rounded-xl border border-line bg-canvas p-5">
                <blockquote className="text-sm leading-relaxed text-ink">&ldquo;{t.quote}&rdquo;</blockquote>
                <figcaption className="mt-3 text-xs text-ink-muted">
                  <span className="font-semibold text-ink">{t.name}</span> · {t.detail}
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Faq() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };
  return (
    <section id="faq" className="scroll-mt-20">
      <div className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">Questions parents ask</h2>
        <div className="mt-8 divide-y divide-line rounded-xl border border-line bg-surface">
          {FAQ.map((f) => (
            <details key={f.q} className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-ink">
                {f.q}
                <span className="text-ink-subtle transition-transform group-open:rotate-45" aria-hidden>+</span>
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
    </section>
  );
}

/** Links to every class group and program page. */
export function ProgramLinks() {
  return (
    <section id="programs" className="scroll-mt-20">
      <div className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">Classes and programs</h2>
        <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {PROGRAMS.map((p) => (
            <li key={p.slug}>
              <Link href={`/programs/${p.slug}`} className="block h-full rounded-xl border border-line bg-surface p-4 transition-colors hover:border-primary-300">
                <span className="font-semibold text-ink">{p.name}</span>
                <span className="mt-1 block text-xs text-ink-muted">{p.subjects.join(' · ')}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
