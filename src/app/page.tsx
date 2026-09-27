import Link from 'next/link';
import { auth } from '@/lib/auth';
import { buttonVariants } from '@/components/ui/button';
import { Logo } from '@/components/ui/logo';
import {
  BellIcon,
  BookOpenIcon,
  CalendarIcon,
  ChatBubbleIcon,
  CheckIcon,
  GraduationCapIcon,
  UsersIcon,
  VideoIcon,
} from '@/components/ui/icons';

// Public home page. Logged-in users can open it too (the dashboard logo links here), and get
// "Go to dashboard" instead of "Log in". Everything here describes what the platform actually does.

const steps = [
  {
    title: 'Get your own teacher',
    body: 'Every student is paired with one teacher, for their exam and their pace. No crowded batches.',
  },
  {
    title: 'Learn live, 1-on-1',
    body: 'Classes run every week on Google Meet, with the topic planned ahead and a reminder before each class.',
  },
  {
    title: 'Ask doubts on WhatsApp',
    body: 'Each student has their own WhatsApp group. Doubts sent there reach the teacher, and answers come straight back.',
  },
  {
    title: 'Keep everything in one place',
    body: 'Class schedule, topics, assignments and notes stay together on your AlmaEd dashboard.',
  },
];

const features = [
  { icon: VideoIcon, title: '1-on-1 live classes', body: 'Your teacher, your questions, your speed, on Google Meet with one tap to join.' },
  { icon: ChatBubbleIcon, title: 'A WhatsApp group for every student', body: 'Doubts, class updates and assignments arrive where students already are.' },
  { icon: CheckIcon, title: 'Private by design', body: 'Messages pass through AlmaEd, so personal phone numbers are never shared.' },
  { icon: BellIcon, title: 'Reminders before every class', body: 'On WhatsApp and email a few hours before, so no class is missed.' },
  { icon: CalendarIcon, title: 'A clear class plan', body: 'A weekly timetable with the topic of each class known in advance.' },
  { icon: BookOpenIcon, title: 'Assignments and notes', body: 'Shared in one folder for the batch, easy to find before a test.' },
];

// A small, static picture of a student's WhatsApp group.
const chat = [
  { from: 'AlmaEd', text: '⏰ Class today at 5:30 pm\nTopic: Quadratic equations', own: false, tone: 'system' },
  { from: 'Teacher', text: 'Please try Q1–Q5 from the sheet before class 🙂', own: false, tone: 'teacher' },
  { from: 'You', text: 'Sir, in Q3 why does the discriminant decide the roots?', own: true, tone: 'student' },
  { from: 'Teacher', text: 'Great question! We’ll start today’s class with it.', own: false, tone: 'teacher' },
] as const;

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
            <a href="#how-it-works" className="hidden rounded-md px-3 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink md:inline-block">
              How it works
            </a>
            <a href="#features" className="hidden rounded-md px-3 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink md:inline-block">
              Features
            </a>
            <a href="#parents" className="hidden rounded-md px-3 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink md:inline-block">
              For parents
            </a>
            <Link href={cta.href} className={buttonVariants({ size: 'md', className: 'ml-1' })}>
              {cta.label}
            </Link>
          </nav>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[36rem] bg-gradient-to-b from-primary-50 via-canvas to-canvas" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-14 sm:px-6 lg:grid-cols-2 lg:pt-20">
            <div className="flex flex-col items-start gap-6">
              <span className="inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1 text-xs font-semibold text-primary-700 shadow-xs ring-1 ring-primary-200">
                <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                1-on-1 coaching for JEE · NEET · Board exams
              </span>
              <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight text-ink sm:text-5xl">
                One teacher.
                <br />
                One student.
                <br />
                <span className="text-primary-600">Real progress.</span>
              </h1>
              <p className="max-w-xl text-lg leading-relaxed text-ink-muted">
                AlmaEd pairs every student with their own teacher for live 1-on-1 classes, and keeps doubts,
                reminders and assignments flowing on WhatsApp, where students already are.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Link href={cta.href} className={buttonVariants({ size: 'lg' })}>
                  {cta.label}
                </Link>
                <a href="#how-it-works" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
                  See how it works
                </a>
              </div>
              <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-muted">
                {['Live classes on Google Meet', 'Doubts on WhatsApp', 'Parents kept in the loop'].map((t) => (
                  <li key={t} className="flex items-center gap-2">
                    <CheckIcon className="h-4 w-4 text-success" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>

            {/* Picture of a student's WhatsApp group */}
            <div className="relative mx-auto w-full max-w-md" aria-hidden="true">
              <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-gradient-to-br from-primary-100 via-accent-soft to-surface blur-2xl" />
              <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-xl">
                <div className="flex items-center gap-3 border-b border-line bg-primary-600 px-4 py-3 text-white">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15">
                    <UsersIcon className="h-5 w-5" />
                  </span>
                  <div className="leading-tight">
                    <p className="text-sm font-semibold">Physics · Class 11</p>
                    <p className="text-xs text-primary-100">You, Parent, AlmaEd</p>
                  </div>
                </div>
                <div className="flex flex-col gap-3 bg-canvas px-4 py-5">
                  {chat.map((m, i) => (
                    <div key={i} className={`flex flex-col gap-1 ${m.own ? 'items-end' : 'items-start'}`}>
                      <span className="text-[11px] font-medium text-ink-subtle">{m.from}</span>
                      <p
                        className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-xs ${
                          m.tone === 'student'
                            ? 'rounded-br-md bg-primary-600 text-white'
                            : m.tone === 'system'
                              ? 'rounded-bl-md border border-accent/30 bg-accent-soft text-ink'
                              : 'rounded-bl-md border border-line bg-surface text-ink'
                        }`}
                      >
                        {m.text}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="scroll-mt-20 border-y border-line bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-wider text-primary-600">How it works</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">Learning that fits around one student</h2>
            </div>
            <ol className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((step, i) => (
                <li key={step.title} className="relative rounded-xl border border-line bg-canvas p-6">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-600 text-sm font-bold text-white shadow-sm">
                    {i + 1}
                  </span>
                  <h3 className="mt-4 text-base font-semibold text-ink">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-20">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-wider text-primary-600">What you get</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                Everything a student needs, nothing they don&rsquo;t
              </h2>
            </div>
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((f) => (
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

        {/* For parents */}
        <section id="parents" className="scroll-mt-20">
          <div className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
            <div className="grid items-center gap-10 overflow-hidden rounded-2xl border border-line bg-surface p-8 shadow-sm sm:p-12 lg:grid-cols-5">
              <div className="lg:col-span-3">
                <p className="text-sm font-semibold uppercase tracking-wider text-accent">For parents</p>
                <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink">Stay in the loop without the chasing</h2>
                <p className="mt-4 max-w-xl leading-relaxed text-ink-muted">
                  Parents are part of their child&rsquo;s WhatsApp group, so they see class timings, topics and
                  assignments as they happen, while the student asks their own doubts directly to the teacher.
                </p>
              </div>
              <ul className="flex flex-col gap-3 lg:col-span-2">
                {[
                  'See every class time and topic',
                  'Get reminders before each class',
                  'Follow assignments and notes',
                  'Your number stays private',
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

        {/* Closing call to action */}
        <section className="px-4 pb-20 sm:px-6">
          <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 rounded-2xl bg-primary-700 px-6 py-14 text-center shadow-lg sm:px-12">
            <GraduationCapIcon className="h-10 w-10 text-accent-bright" />
            <h2 className="max-w-2xl text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Already learning with AlmaEd?
            </h2>
            <p className="max-w-xl text-primary-100">
              See your classes, join with one tap and keep your assignments in one place.
            </p>
            <Link
              href={cta.href}
              className="inline-flex h-11 items-center justify-center rounded-md bg-white px-6 text-base font-semibold text-primary-700 shadow-sm transition-colors duration-200 hover:bg-primary-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-primary-700"
            >
              {cta.label}
            </Link>
            <p className="text-sm text-primary-200">New here? Accounts are created by the AlmaEd team when you enrol.</p>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-ink-subtle sm:flex-row sm:px-6">
          <Logo className="text-base" />
          <p>© {new Date().getFullYear()} AlmaEd · 1-on-1 coaching for JEE, NEET and Board exams</p>
        </div>
      </footer>
    </div>
  );
}
