import Image from 'next/image';
import Link from 'next/link';
import { auth } from '@/lib/auth';
import heroBanner from '@/assets/hero-banner.jpg';
import { buttonVariants } from '@/components/ui/button';
import { Logo } from '@/components/ui/logo';
import {
  BookOpenIcon,
  CalendarIcon,
  ChatBubbleIcon,
  CheckIcon,
  GraduationCapIcon,
  MailIcon,
  PhoneIcon,
  UsersIcon,
  VideoIcon,
} from '@/components/ui/icons';

// Public home page, written for parents. Logged-in users can open it too (the dashboard logo links
// here), and get "Go to dashboard" instead of "Log in". How messages are carried behind the scenes
// is deliberately not described here.

const PHONE = '7363088804';
const EMAIL = 'almaed021@gmail.com';
const PHONE_SHOWN = `+91 ${PHONE.slice(0, 5)} ${PHONE.slice(5)}`;

// The full learning loop every student gets.
const loop = [
  { icon: VideoIcon, title: 'Live one-on-one classes', body: 'Online, face to face with their own teacher. Every question gets asked, every answer is for your child.' },
  { icon: BookOpenIcon, title: 'Assignments after every class', body: 'Practice that locks in what was taught that day, checked by the same teacher.' },
  { icon: CalendarIcon, title: 'Weekly tests', body: 'Track progress week by week and catch gaps early, long before the real exam.' },
  { icon: ChatBubbleIcon, title: 'Doubt-clearing sessions', body: 'Whenever your child gets stuck, they get help from the teacher who knows how they think.' },
  { icon: GraduationCapIcon, title: 'Weekly mentoring', body: 'Strategy, time management and motivation, from someone who has faced the same pressure.' },
  { icon: UsersIcon, title: 'No batches, ever', body: 'Pace, depth and style shaped around your child, so no one is rushed and no one is held back.' },
];

// A static picture of one student's week.
const week = [
  { day: 'Mon', text: 'Live class · Quadratic equations', tone: 'class' },
  { day: 'Tue', text: 'Assignment: 10 practice problems', tone: 'work' },
  { day: 'Thu', text: 'Live class · Doubt-clearing', tone: 'class' },
  { day: 'Sat', text: 'Weekly test · 82% (up from 71%)', tone: 'test' },
  { day: 'Sun', text: 'Mentoring · Planning next week', tone: 'mentor' },
] as const;

const toneClass = {
  class: 'bg-primary-50 text-primary-700 ring-primary-100',
  work: 'bg-surface-muted text-ink ring-line',
  test: 'bg-success-soft text-success ring-success/20',
  mentor: 'bg-accent-soft text-ink ring-accent/30',
} as const;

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
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="hidden rounded-md px-3 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink md:inline-block"
              >
                {label}
              </a>
            ))}
            <Link href={cta.href} className={buttonVariants({ size: 'md', className: 'ml-1' })}>
              {cta.label}
            </Link>
          </nav>
        </div>
      </header>

      <main>
        {/* Brand banner. On phones it is cropped (not shrunk) so the headline stays readable. */}
        <Image
          src={heroBanner}
          alt="1-on-1 classes, weekly tests, regular mentoring. Learn from those who've cracked it."
          priority
          sizes="100vw"
          className="h-32 w-full object-cover object-[62%_50%] sm:h-auto"
        />

        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[36rem] bg-gradient-to-b from-primary-50 via-canvas to-canvas" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-14 sm:px-6 lg:grid-cols-2 lg:pt-20">
            <div className="flex flex-col items-start gap-6">
              <span className="inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1 text-xs font-semibold text-primary-700 shadow-xs ring-1 ring-primary-200">
                <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                Taught by IITians &amp; Ivy League students
              </span>
              <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight text-ink sm:text-5xl">
                One mentor.
                <br />
                One student.
                <br />
                <span className="text-primary-600">Real progress.</span>
              </h1>
              <p className="max-w-xl text-lg leading-relaxed text-ink-muted">
                AlmaEd is a one-on-one coaching institute where every class is taught by people who cracked
                JEE or earned an Ivy League admit, and now teach and guide your child personally.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <a href="#contact" className={buttonVariants({ size: 'lg' })}>
                  Talk to us
                </a>
                <a href="#how-we-teach" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
                  See how we teach
                </a>
              </div>
              <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-muted">
                {['Live 1-on-1 classes', 'Weekly tests & mentoring', 'JEE · NEET · IIT · Ivy · School'].map((t) => (
                  <li key={t} className="flex items-center gap-2">
                    <CheckIcon className="h-4 w-4 text-success" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>

            {/* Picture of one student's week */}
            <div className="relative mx-auto w-full max-w-md" aria-hidden="true">
              <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-gradient-to-br from-primary-100 via-accent-soft to-surface blur-2xl" />
              <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-xl">
                <div className="flex items-center gap-3 border-b border-line bg-primary-600 px-4 py-3 text-white">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15">
                    <GraduationCapIcon className="h-5 w-5" />
                  </span>
                  <div className="leading-tight">
                    <p className="text-sm font-semibold">Your child&rsquo;s week at AlmaEd</p>
                    <p className="text-xs text-primary-100">Maths · Class 11 · with an IITian mentor</p>
                  </div>
                </div>
                <ul className="flex flex-col gap-2.5 bg-canvas px-4 py-5">
                  {week.map((w) => (
                    <li key={w.day} className="flex items-center gap-3">
                      <span className="w-9 flex-none text-xs font-semibold text-ink-subtle">{w.day}</span>
                      <span className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium ring-1 ring-inset ${toneClass[w.tone]}`}>
                        {w.text}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Pull quote */}
        <section className="border-y border-line bg-surface">
          <figure className="mx-auto max-w-4xl px-4 py-14 text-center sm:px-6">
            <blockquote className="text-2xl font-bold leading-snug tracking-tight text-ink sm:text-3xl">
              &ldquo;Most coaching ends when the class does.{' '}
              <span className="text-primary-600">Ours doesn&rsquo;t.</span>&rdquo;
            </blockquote>
            <figcaption className="mt-4 text-sm text-ink-muted">Every student gets the full learning loop, every week.</figcaption>
          </figure>
        </section>

        {/* How we teach: the learning loop */}
        <section id="how-we-teach" className="scroll-mt-20">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-wider text-primary-600">How we teach</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">The full learning loop</h2>
              <p className="mt-4 leading-relaxed text-ink-muted">
                Real teaching happens between teacher and student, live. Everything else is there to make sure
                what&rsquo;s learnt in class actually stays.
              </p>
            </div>
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {loop.map((f) => (
                <div
                  key={f.title}
                  className="group rounded-xl border border-line bg-surface p-6 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-md"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary-50 text-primary-600 ring-1 ring-inset ring-primary-100 transition-colors group-hover:bg-primary-600 group-hover:text-white">
                    <f.icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 text-base font-semibold text-ink">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Why AlmaEd */}
        <section id="why-almaed" className="scroll-mt-20 border-y border-line bg-surface">
          <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wider text-primary-600">Why AlmaEd</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                Learn from someone who has already walked that road
              </h2>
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
          </div>
        </section>

        {/* For parents */}
        <section id="parents" className="scroll-mt-20">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <div className="grid items-center gap-10 overflow-hidden rounded-2xl border border-line bg-surface p-8 shadow-sm sm:p-12 lg:grid-cols-5">
              <div className="lg:col-span-3">
                <p className="text-sm font-semibold uppercase tracking-wider text-accent">For parents</p>
                <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink">We hand-hold your child through every step</h2>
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
          </div>
        </section>

        {/* Contact */}
        <section id="contact" className="scroll-mt-20 px-4 pb-20 sm:px-6">
          <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 rounded-2xl bg-gradient-to-r from-primary-900 to-primary-600 px-6 py-14 text-center shadow-lg sm:px-12">
            <PhoneIcon className="h-10 w-10 text-accent-bright" />
            <h2 className="max-w-2xl text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Let&rsquo;s talk about your child&rsquo;s goals
            </h2>
            <p className="max-w-xl text-primary-100">
              Call or email us. We&rsquo;ll understand where your child is today and match them with the right mentor.
            </p>
            <div className="flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row">
              <a
                href={`tel:+91${PHONE}`}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-white px-6 text-base font-semibold text-primary-700 shadow-sm transition-colors duration-200 hover:bg-primary-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-primary-700"
              >
                <PhoneIcon className="h-5 w-5" />
                {PHONE_SHOWN}
              </a>
              <a
                href={`mailto:${EMAIL}`}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-white/10 px-6 text-base font-semibold text-white ring-1 ring-inset ring-white/30 transition-colors duration-200 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-primary-700"
              >
                <MailIcon className="h-5 w-5" />
                {EMAIL}
              </a>
            </div>
            <p className="text-sm text-primary-200">
              Already learning with AlmaEd?{' '}
              <Link href={cta.href} className="font-semibold text-white underline-offset-4 hover:underline">
                {cta.label}
              </Link>
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-surface">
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
