import Link from 'next/link';
import { auth } from '@/lib/auth';
import { buttonVariants } from '@/components/ui/button';
import { Logo } from '@/components/ui/logo';
import { CheckIcon, GraduationCapIcon, MailIcon, PhoneIcon } from '@/components/ui/icons';
import { Hero } from '@/components/landing/hero';
import { LoopExplorer } from '@/components/landing/loop-explorer';
import { Reveal } from '@/components/landing/reveal';
import { AlmoCorner, AlmoRoam } from '@/components/landing/almo-live';

// Public home page, written for parents. Logged-in users can open it too (the dashboard logo links
// here), and get "Go to dashboard" instead of "Log in". How messages are carried behind the scenes
// is deliberately not described here.

const PHONE = '7363088804';
const EMAIL = 'almaed021@gmail.com';
const PHONE_SHOWN = `+91 ${PHONE.slice(0, 5)} ${PHONE.slice(5)}`;

// A static picture of one student's week.
const week = [
  { day: 'Mon', text: 'Live class · Quadratic equations', tone: 'class' },
  { day: 'Tue', text: 'Assignment: 10 practice problems', tone: 'work' },
  { day: 'Thu', text: 'Live class · Doubt-clearing', tone: 'class' },
  { day: 'Sat', text: 'Weekly test · 82% (up from 71%)', tone: 'test' },
  { day: 'Sun', text: 'Mentoring · Planning next week', tone: 'mentor' },
] as const;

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

const toneClass = {
  class: 'bg-primary-50 text-primary-700 ring-primary-100',
  work: 'bg-surface-muted text-ink ring-line',
  test: 'bg-success-soft text-success ring-success/20',
  mentor: 'bg-accent-soft text-ink ring-accent/30',
} as const;

// Section labels and headings: a small tinted pill over a large, medium-weight title.
const eyebrow = 'inline-flex rounded-full bg-primary-50 px-3 py-1 text-xs font-medium text-primary-700';
const heading = 'mt-4 text-3xl font-medium leading-[1.15] tracking-[-0.03em] text-ink sm:text-[2.5rem]';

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
              ['/book', 'Book a demo'],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="hidden rounded-md px-3 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink md:inline-block"
              >
                {label}
              </a>
            ))}
            {!session && (
              <Link href="/register" className={buttonVariants({ variant: 'secondary', size: 'md', className: 'ml-1 hidden sm:inline-flex' })}>
                Try free
              </Link>
            )}
            <Link href={cta.href} className={buttonVariants({ size: 'md', className: 'ml-1' })}>
              {cta.label}
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <Hero />
        <AlmoCorner />
        <AlmoRoam />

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
                <li key={s.title} className="rounded-xl border border-line bg-surface p-6 shadow-sm">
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
          </Reveal>
          <Reveal delay={150} className="relative mx-auto w-full max-w-md">
            <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm" aria-hidden="true">
              <div className="flex items-center gap-3 border-b border-line px-4 py-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-50 text-primary-600">
                  <GraduationCapIcon className="h-5 w-5" />
                </span>
                <div className="leading-tight">
                  <p className="text-sm font-medium text-ink">Your child&rsquo;s week at AlmaEd</p>
                  <p className="text-xs text-ink-subtle">Maths · Class 11 · with an IITian mentor</p>
                </div>
              </div>
              <ul className="flex flex-col gap-2.5 bg-canvas px-4 py-5">
                {week.map((w, i) => (
                  <li key={w.day} className="anim-rise flex items-center gap-3" style={{ animationDelay: `${0.2 + i * 0.25}s` }}>
                    <span className="w-9 flex-none text-xs font-semibold text-ink-subtle">{w.day}</span>
                    <span className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium ring-1 ring-inset ${toneClass[w.tone]}`}>{w.text}</span>
                  </li>
                ))}
              </ul>
            </div>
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

        {/* Contact */}
        <section id="contact" className="scroll-mt-20 px-4 pb-20 sm:px-6">
          <Reveal className="bg-grid mx-auto flex max-w-6xl flex-col items-center gap-6 rounded-2xl border border-line bg-surface px-6 py-14 text-center shadow-sm sm:px-12">
            <h2 className={`${heading} max-w-2xl`}>Let&rsquo;s talk about your child&rsquo;s goals</h2>
            <p className="max-w-xl text-ink-muted">
              Call or email us. We&rsquo;ll understand where your child is today and match them with the right mentor.
            </p>
            <div className="flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row">
              <a href={`tel:+91${PHONE}`} className={buttonVariants({ size: 'lg' })}>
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
