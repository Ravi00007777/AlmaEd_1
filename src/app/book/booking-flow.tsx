'use client';

import { useState, useTransition } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { BOARDS, SUBJECTS } from '@/config/site';
import { createLead } from '@/lib/lead-actions';

// One question a screen, mobile first: class → board → subjects → goal → name → WhatsApp → city → time.
const GRADES = [...Array.from({ length: 10 }, (_, i) => String(i + 3)), 'college'];
const GOALS = ['School marks', 'Board exams', 'JEE', 'NEET', 'Olympiads', 'IGCSE', 'IBDP', 'College'];
const SLOTS = ['Weekday mornings', 'Weekday afternoons', 'Weekday evenings', 'Weekends', 'Any time'];
// A program page's band ("9-10") picks its first class; its goal maps onto ours.
const GOAL_FROM: Record<string, string> = { School: 'School marks', Boards: 'Board exams' };

type Answers = { grade: string; board: string; subjects: string[]; goal: string; parentName: string; phone: string; city: string; slot: string; website: string };

const choice = (on: boolean) =>
  `w-full rounded-lg border px-4 py-3 text-left text-base font-medium transition-colors ${on ? 'border-primary-600 bg-primary-50 text-primary-700' : 'border-line bg-surface text-ink hover:border-primary-300'}`;
const input = 'h-12 w-full rounded-lg border border-line bg-surface px-4 text-base text-ink focus:border-primary-500 focus:outline-none';

export function BookingFlow({ prefill }: { prefill: { grade?: string; goal?: string; board?: string; ref?: string } }) {
  const [a, setA] = useState<Answers>({
    grade: prefill.grade === 'college' ? 'college' : (prefill.grade?.split('-')[0] ?? ''),
    board: [prefill.board, prefill.goal].find((b) => BOARDS.includes(b ?? '')) ?? '',
    subjects: [],
    goal: GOAL_FROM[prefill.goal ?? ''] ?? (GOALS.includes(prefill.goal ?? '') ? prefill.goal! : ''),
    parentName: '',
    phone: '',
    city: '',
    slot: '',
    website: '',
  });
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const set = (patch: Partial<Answers>) => setA((x) => ({ ...x, ...patch }));
  const pick = (patch: Partial<Answers>) => {
    set(patch);
    setStep((s) => s + 1);
  };

  const steps: { title: string; ok: boolean; body: React.ReactNode; auto?: boolean }[] = [
    {
      title: 'Which class is your child in?',
      ok: !!a.grade,
      auto: true,
      body: (
        <div className="grid grid-cols-3 gap-2">
          {GRADES.map((g) => (
            <button key={g} type="button" className={choice(a.grade === g)} onClick={() => pick({ grade: g })}>
              {g === 'college' ? 'College' : `Class ${g}`}
            </button>
          ))}
        </div>
      ),
    },
    {
      title: 'Which board?',
      ok: !!a.board,
      auto: true,
      body: (
        <div className="flex flex-col gap-2">
          {[...BOARDS, 'Not sure / other'].map((b) => (
            <button key={b} type="button" className={choice(a.board === b)} onClick={() => pick({ board: b })}>
              {b}
            </button>
          ))}
        </div>
      ),
    },
    {
      title: 'Which subjects? (pick all that apply)',
      ok: a.subjects.length > 0,
      body: (
        <div className="flex flex-col gap-2">
          {SUBJECTS.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={a.subjects.includes(s)}
              className={choice(a.subjects.includes(s))}
              onClick={() => set({ subjects: a.subjects.includes(s) ? a.subjects.filter((x) => x !== s) : [...a.subjects, s] })}
            >
              {a.subjects.includes(s) ? '✓ ' : ''}
              {s}
            </button>
          ))}
        </div>
      ),
    },
    {
      title: 'What is the main goal?',
      ok: !!a.goal,
      auto: true,
      body: (
        <div className="grid grid-cols-2 gap-2">
          {GOALS.map((g) => (
            <button key={g} type="button" className={choice(a.goal === g)} onClick={() => pick({ goal: g })}>
              {g}
            </button>
          ))}
        </div>
      ),
    },
    {
      title: 'Your name (parent)',
      ok: a.parentName.trim().length >= 2,
      body: <input className={input} autoFocus autoComplete="name" value={a.parentName} onChange={(e) => set({ parentName: e.target.value })} aria-label="Parent name" />,
    },
    {
      title: 'Your WhatsApp number',
      ok: a.phone.replace(/\D/g, '').length >= 10,
      body: (
        <>
          <input className={input} autoFocus type="tel" inputMode="tel" autoComplete="tel" placeholder="98765 43210" value={a.phone} onChange={(e) => set({ phone: e.target.value })} aria-label="WhatsApp number" />
          <p className="mt-2 text-sm text-ink-muted">We&rsquo;ll use it only to arrange the demo. Outside India, start with + and your country code.</p>
        </>
      ),
    },
    {
      title: 'Which city are you in?',
      ok: a.city.trim().length >= 2,
      body: <input className={input} autoFocus autoComplete="address-level2" value={a.city} onChange={(e) => set({ city: e.target.value })} aria-label="City" />,
    },
    {
      title: 'When suits you best for classes?',
      ok: !!a.slot,
      body: (
        <div className="flex flex-col gap-2">
          {SLOTS.map((s) => (
            <button key={s} type="button" className={choice(a.slot === s)} onClick={() => set({ slot: s })}>
              {s}
            </button>
          ))}
        </div>
      ),
    },
  ];

  if (done) {
    return (
      <div className="flex flex-col items-start gap-3 py-10">
        <h1 className="text-2xl font-bold">Thank you, {a.parentName.trim().split(/\s+/)[0]}!</h1>
        <p className="text-ink-muted">We&rsquo;ve got your request for a free demo. We&rsquo;ll contact you on WhatsApp soon to fix a time.</p>
        <a href="/" className={buttonVariants({ variant: 'secondary' })}>
          Back to home
        </a>
      </div>
    );
  }

  const last = step === steps.length - 1;
  const current = steps[step]!;
  const submit = () =>
    start(async () => {
      setError('');
      const res = await createLead({ source: 'book', ...a, grade: a.grade || undefined, referralCode: prefill.ref });
      if (res.ok) setDone(true);
      else setError(res.error);
    });

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (!current.ok) return;
        if (last) submit();
        else setStep(step + 1);
      }}
    >
      <div>
        <p className="text-xs font-medium text-ink-subtle">
          Free demo · step {step + 1} of {steps.length}
        </p>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={step + 1}>
          <div className="h-full rounded-full bg-primary-600 transition-all" style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
        </div>
      </div>
      <h1 className="text-2xl font-bold tracking-tight">{current.title}</h1>
      {current.body}
      {/* Honeypot: hidden from people, filled in by bots. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={a.website} onChange={(e) => set({ website: e.target.value })} />
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex items-center gap-3">
        {step > 0 && (
          <button type="button" className={buttonVariants({ variant: 'ghost', size: 'lg' })} onClick={() => setStep(step - 1)}>
            Back
          </button>
        )}
        {(!current.auto || current.ok) && (
          <button type="submit" disabled={!current.ok || pending} className={buttonVariants({ size: 'lg', className: 'flex-1' })}>
            {last ? (pending ? 'Booking…' : 'Book my FREE demo') : 'Next'}
          </button>
        )}
      </div>
    </form>
  );
}
