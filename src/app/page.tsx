import Link from 'next/link';
import { Suspense } from 'react';
import { auth } from '@/lib/auth';
import { buttonVariants } from '@/components/ui/button';
import { Logo } from '@/components/ui/logo';
import { CheckIcon, MailIcon, PhoneIcon } from '@/components/ui/icons';
import { Hero } from '@/components/landing/hero';
import { LoopExplorer } from '@/components/landing/loop-explorer';
import { Reveal } from '@/components/landing/reveal';
import { AlmoCorner, AlmoRoam } from '@/components/landing/almo-live';
import { CountUp } from '@/components/landing/count-up';
import { WeekDemo } from '@/components/landing/week-demo';

// Public home page, written for parents. Logged-in users can open it too (the dashboard logo links
// here), and get "Go to dashboard" instead of "Log in". How messages are carried behind the scenes
// is deliberately not described here.

const PHONE = '7363088804';
const EMAIL = 'almaed021@gmail.com';
const PHONE_SHOWN = `+91 ${PHONE.slice(0, 5)} ${PHONE.slice(5)}`;

// What we teach, as a grid of cards under the pull quote.
const subjects = [
  { symbol: 'π', title: 'JEE Maths', caption: 'Live 1-on-1 with an IITian' },
  { symbol: '⚛', title: 'JEE Physics', caption: 'Concepts first, then practice' },
  { symbol: 'H₂O', title: 'JEE Chemistry', caption: 'Reactions that finally make sense' },
  { symbol: 'Bio', title: 'NEET Biology', caption: 'Diagrams, recall and weekly tests' },
  { symbol: 'Σ', title: 'Board Maths', caption: 'Steady marks, chapter by chapter' },
  { symbol: '∫', title: 'IIT preparation', caption: 'Mock tests and mentoring' },
  { symbol: '✎', title: 'Ivy League essays', caption: 'Guided by Ivy League students' },
  { symbol: '√x', title: 'School subjects', caption: 'Help that sticks after class' },
  { symbol: '★', title: 'Weekly tests', caption: 'See the progress every week' },
];

// How it starts: three steps, each ending at the same button.
const steps = [
  { title: 'Book a free demo', body: 'Pick a time that suits you. We confirm it and send the class link.' },
  { title: 'Meet your mentor', body: 'A live 1-on-1 class with an IITian or Ivy League mentor, matched to your child’s goals.' },
  { title: 'Learn every week', body: 'Live classes, checked practice, a weekly test and mentoring. You follow it all on the dashboard.' },
];

// Only what is true today; keep these in step with the product.
const faqs = [
  { q: 'Is the demo class really free?', a: 'Yes. Pick a time on the booking page and we send you the class link. There is nothing to pay.' },
  { q: 'Who will teach my child?', a: 'An IITian or an Ivy League student, matched to your child’s subject and goals.' },
  { q: 'Are the classes 1-on-1?', a: 'Yes. Every class is live and 1-on-1, on Google Meet.' },
  { q: 'How do I follow my child’s progress?', a: 'Log in with your child’s account to see their classes, attendance, the teacher’s notes and test scores. We also email you a progress report each month.' },
  { q: 'What times are the classes?', a: 'We fix times that suit your child. All times are in IST.' },
  { q: 'How do I pay the fees?', a: 'On the Fees page of your child’s dashboard.' },
];

// Section labels and headings: a small tinted pill over a large, medium-weight title.
const eyebrow = 'inline-flex rounded-full bg-primary-50 px-3 py-1 text-xs font-medium text-primary-700';
const heading = 'mt-4 text-3xl font-medium leading-[1.15] tracking-[-0.03em] text-ink sm:text-[2.5rem]';

// Real numbers, counted daily (src/lib/home-stats.ts); nothing while there are none to show. The
// database client is imported here, not at the top, so loading it doesn't delay the page either.
async function StatsStrip() {
  const { homeStats } = await import('@/lib/home-stats-data');
  const stats = await homeStats();
  if (stats.length === 0) return null;
  return (
    <section aria-label="AlmaEd in numbers" className="border-t border-line bg-surface">
      <dl className="mx-auto grid max-w-6xl gap-8 px-4 py-12 text-center sm:auto-cols-fr sm:grid-flow-col sm:px-6">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col-reverse gap-1">
            <dt className="text-sm text-ink-muted">{s.label}</dt>
            <dd className="text-4xl font-medium tracking-[-0.03em] text-primary-600 sm:text-5xl">
              <CountUp value={s.value} decimals={s.decimals} />
              {s.suffix}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default async function HomePage() {
  const session = await auth();
  // /dashboard forwards to the user's own dashboard (see middleware).
  const cta = session ? { href: '/dashboard', label: 'Go to dashboard' } : { href: '/login', label: 'Log in' };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Top bar: logo left, Log in (or Go to dashboard) top right */}
      <header className="sticky top-0 z-40 border-b border-line/80 bg-surface/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="rounded-md" aria-label="AlmaEd home">
            <Logo tagline className="text-xl" />
          </Link>
          <nav className="flex items-center gap-1 sm:gap-2" aria-label="Main">
            {[
              ['#how-we-teach', 'How we teach'],
              ['#why-almaed', 'Why AlmaEd'],
              ['#parents', 'For parents'],
              ['#contact', 'Contact'],
              ['/courses', 'Courses'],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="hidden rounded-md px-3 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink md:inline-block"
              >
                {label}
              </a>
            ))}
            <Link href={cta.href} className={buttonVariants({ variant: session ? 'primary' : 'secondary', size: 'md', className: 'ml-1' })}>
              {cta.label}
            </Link>
            {!session && (
              <Link href="/book" className={buttonVariants({ size: 'md', className: 'ml-1 hidden sm:inline-flex' })}>
                Book a free demo
              </Link>
            )}
          </nav>
        </div>
      </header>

      <main>
        <Hero />
        <AlmoCorner />
        <AlmoRoam />

        {/* Streams in on its own, so the database never holds up the rest of the page */}
        <Suspense fallback={null}>
          <StatsStrip />
        </Suspense>

        {/* Pull quote */}
        <section className="border-y border-line bg-surface">
          <figure className="mx-auto max-w-4xl px-4 py-14 text-center sm:px-6">
            <blockquote className="text-2xl font-medium leading-snug tracking-tight text-ink sm:text-3xl">
              &ldquo;Most coaching ends when the class does.{' '}
              <span className="text-primary-600">Ours doesn&rsquo;t.</span>&rdquo;
            </blockquote>
            <figcaption className="mt-4 text-sm text-ink-muted">Every student gets the full learning loop, every week.</figcaption>
          </figure>
        </section>

        {/* What we teach */}
        <section className="mx-auto max-w-6xl px-4 pt-20 sm:px-6">
          <Reveal className="mx-auto max-w-2xl text-center">
            <span className={eyebrow}>What we teach</span>
            <h2 className={heading}>
              Every subject. <span className="text-primary-600">One mentor.</span>
            </h2>
            <p className="mt-4 leading-relaxed text-ink-muted">
              From JEE and NEET to school subjects and Ivy League essays, taught live, 1-on-1.
            </p>
          </Reveal>
          <Reveal delay={100}>
            <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {subjects.map((s) => (
                <li key={s.title} className="lift rounded-xl border border-line bg-surface p-6 shadow-sm">
                  <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary-50 text-lg font-semibold text-primary-700" aria-hidden="true">
                    {s.symbol}
                  </span>
                  <h3 className="mt-4 font-medium text-ink">{s.title}</h3>
                  <p className="mt-1 text-sm text-ink-muted">{s.caption}</p>
                </li>
              ))}
            </ul>
          </Reveal>
        </section>

        {/* One student's week */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-20 sm:px-6 lg:grid-cols-2">
          <Reveal>
            <span className={eyebrow}>A week at AlmaEd</span>
            <h2 className={heading}>A whole week of learning, not one class</h2>
            <p className="mt-4 leading-relaxed text-ink-muted">
              Every week your child gets live classes, practice that is checked, a test that shows exactly where they stand,
              help whenever they are stuck, and a mentor who plans the next week with them.
            </p>
            <p className="mt-4 text-sm font-medium text-primary-600">Tap a day, or open the test report.</p>
          </Reveal>
          <Reveal delay={150} className="relative mx-auto w-full max-w-md">
            <WeekDemo />
          </Reveal>
        </section>

        {/* How we teach: the learning loop */}
        <section id="how-we-teach" className="scroll-mt-20">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <Reveal className="max-w-2xl">
              <span className={eyebrow}>How we teach</span>
              <h2 className={heading}>The full learning loop</h2>
              <p className="mt-4 leading-relaxed text-ink-muted">
                Real teaching happens between teacher and student, live. Everything else is there to make sure
                what&rsquo;s learnt in class actually stays.
              </p>
            </Reveal>
            <LoopExplorer />
          </div>
        </section>

        {/* Why AlmaEd */}
        <section id="why-almaed" className="scroll-mt-20 border-y border-line bg-surface">
          <Reveal className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2">
            <div>
              <span className={eyebrow}>Why AlmaEd</span>
              <h2 className={heading}>Learn from someone who has already walked that road</h2>
              <p className="mt-4 leading-relaxed text-ink-muted">
                Whether your child is aiming for IIT, the Ivy League, or top marks at school, their teacher has been
                exactly where they are, and made it through. That experience goes into every class, every test and
                every mentoring session.
              </p>
              <p className="mt-4 leading-relaxed text-ink-muted">
                There are no batches and no one-size-fits-all lessons. Our faculty shape the pace, depth and style of
                every class around your child&rsquo;s learning capability.
              </p>
            </div>
            <div className="flex flex-col gap-4">
              {[
                { title: 'IITians & Ivy League students', body: 'Every class, every time. No stand-ins.' },
                { title: 'One teacher who knows your child', body: 'Their strengths, their gaps, how they think.' },
                { title: 'Beyond marks', body: 'Strategy, time management and motivation are taught too.' },
              ].map((p) => (
                <div key={p.title} className="flex items-start gap-4 rounded-xl border border-line bg-canvas p-5">
                  <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-primary-600 text-white shadow-sm">
                    <CheckIcon className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="font-semibold text-ink">{p.title}</h3>
                    <p className="mt-1 text-sm text-ink-muted">{p.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </Reveal>
        </section>

        {/* How it starts: the steps draw in one after another */}
        <section id="get-started" className="scroll-mt-20">
          <div className="mx-auto max-w-6xl px-4 pt-20 sm:px-6">
            <Reveal className="mx-auto max-w-2xl text-center">
              <span className={eyebrow}>How it starts</span>
              <h2 className={heading}>Three steps to the right mentor</h2>
            </Reveal>
            <ol className="mt-12 grid gap-4 md:grid-cols-3">
              {steps.map((s, i) => (
                <li key={s.title}>
                  <Reveal delay={i * 150} className="h-full">
                    <div className="lift h-full rounded-xl border border-line bg-surface p-6 shadow-sm">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-600 text-sm font-semibold text-white">{i + 1}</span>
                      <h3 className="mt-4 font-medium text-ink">{s.title}</h3>
                      <p className="mt-1 text-sm text-ink-muted">{s.body}</p>
                    </div>
                  </Reveal>
                </li>
              ))}
            </ol>
            <div className="mt-10 flex justify-center">
              <Link href="/book" className={buttonVariants({ size: 'lg' })}>
                Book a free demo
              </Link>
            </div>
          </div>
        </section>

        {/* For parents */}
        <section id="parents" className="scroll-mt-20">
          <Reveal className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <div className="grid items-center gap-10 overflow-hidden rounded-2xl border border-line bg-surface p-8 shadow-sm sm:p-12 lg:grid-cols-5">
              <div className="lg:col-span-3">
                <span className={eyebrow}>For parents</span>
                <h2 className={heading}>We hand-hold your child through every step</h2>
                <p className="mt-4 max-w-xl leading-relaxed text-ink-muted">
                  From strong school foundations to exam day and admissions, your child has a teacher and mentor who
                  is invested in how far they go, not just in finishing the syllabus.
                </p>
                <blockquote className="mt-6 border-l-4 border-accent pl-4 text-lg font-semibold italic text-ink">
                  &ldquo;No one is rushed. No one is held back.&rdquo;
                </blockquote>
              </div>
              <ul className="flex flex-col gap-3 lg:col-span-2">
                {[
                  'Real, live interaction with the teacher',
                  'Weekly tests show exactly where they stand',
                  'Mentoring on strategy and motivation',
                  'Class plan and assignments on the dashboard',
                ].map((t) => (
                  <li key={t} className="flex items-center gap-3 rounded-lg bg-canvas px-4 py-3 text-sm font-medium text-ink">
                    <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-success-soft text-success">
                      <CheckIcon className="h-3.5 w-3.5" />
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </section>

        {/* FAQ: native <details>, no script */}
        <section id="faq" className="scroll-mt-20 px-4 pb-20 sm:px-6">
          <Reveal className="mx-auto max-w-3xl">
            <h2 className={`${heading} text-center`}>Questions parents ask</h2>
            <div className="mt-10 divide-y divide-line rounded-2xl border border-line bg-surface">
              {faqs.map((f) => (
                <details key={f.q} className="group px-6 py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-ink [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span className="text-xl leading-none text-ink-subtle transition-transform group-open:rotate-45" aria-hidden="true">
                      +
                    </span>
                  </summary>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.a}</p>
                </details>
              ))}
            </div>
          </Reveal>
        </section>

        {/* Contact */}
        <section id="contact" className="scroll-mt-20 px-4 pb-20 sm:px-6">
          <Reveal className="bg-grid mx-auto flex max-w-6xl flex-col items-center gap-6 rounded-2xl border border-line bg-surface px-6 py-14 text-center shadow-sm sm:px-12">
            <h2 className={`${heading} max-w-2xl`}>Let&rsquo;s talk about your child&rsquo;s goals</h2>
            <p className="max-w-xl text-ink-muted">
              Book a free demo, or call or email us. We&rsquo;ll understand where your child is today and match them with the right mentor.
            </p>
            <div className="flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row">
              <Link href="/book" className={buttonVariants({ size: 'lg' })}>
                Book a free demo
              </Link>
              <a href={`tel:+91${PHONE}`} className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
                <PhoneIcon className="h-5 w-5" />
                {PHONE_SHOWN}
              </a>
              <a href={`mailto:${EMAIL}`} className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
                <MailIcon className="h-5 w-5" />
                {EMAIL}
              </a>
            </div>
            <p className="text-sm text-ink-subtle">
              Already learning with AlmaEd?{' '}
              <Link href={cta.href} className="font-medium text-primary-600 underline-offset-4 hover:underline">
                {cta.label}
              </Link>
            </p>
          </Reveal>
        </section>
      </main>

      {/* Room at the bottom, so Almo walking along the screen never covers the footer. */}
      <footer className="border-t border-line bg-surface pb-20">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-ink-subtle sm:flex-row sm:px-6">
          <Logo className="text-base" />
          <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <a href={`tel:+91${PHONE}`} className="hover:text-ink">{PHONE_SHOWN}</a>
            <a href={`mailto:${EMAIL}`} className="hover:text-ink">{EMAIL}</a>
          </p>
          <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <Link href="/privacy" className="hover:text-ink">Privacy</Link>
            <Link href="/terms" className="hover:text-ink">Terms</Link>
            <span>© {new Date().getFullYear()} AlmaEd · 1-on-1 coaching by IITians</span>
          </p>
        </div>
      </footer>
    </div>
  );
}
