'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useFormState } from 'react-dom';
import { useRouter } from 'next/navigation';
import { buttonVariants } from '@/components/ui/button';
import { submitDiagnostic, unlockReport } from '@/lib/diagnostic-actions';

/** One question a screen, with the time left; submits itself when time runs out. */
export function DiagnosticTest({ token, questions, deadline }: { token: string; questions: { id: string; prompt: string; options: string[] }[]; deadline: number }) {
  const router = useRouter();
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<number[]>(() => questions.map(() => -1));
  const [left, setLeft] = useState(() => Math.max(0, deadline - Date.now()));
  const [pending, start] = useTransition();
  const sent = useRef(false);
  const submit = () => {
    if (sent.current) return;
    sent.current = true;
    start(async () => {
      await submitDiagnostic(token, answers);
      router.refresh();
    });
  };
  useEffect(() => {
    const t = setInterval(() => setLeft(Math.max(0, deadline - Date.now())), 1000);
    return () => clearInterval(t);
  }, [deadline]);
  useEffect(() => {
    if (left === 0) submit();
  });

  const q = questions[i]!;
  const mm = Math.floor(left / 60000);
  const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, '0');
  const last = i === questions.length - 1;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between text-sm">
        <span className="text-ink-muted">
          Question {i + 1} of {questions.length}
        </span>
        <span className={`tabular-nums font-semibold ${left < 60e3 ? 'text-danger' : 'text-ink'}`} aria-live="polite">
          {mm}:{ss}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-primary-600 transition-all" style={{ width: `${((i + 1) / questions.length) * 100}%` }} />
      </div>
      <h1 className="text-xl font-semibold">{q.prompt}</h1>
      <div className="flex flex-col gap-2">
        {q.options.map((o, k) => (
          <button
            key={k}
            type="button"
            onClick={() => setAnswers((a) => a.map((x, j) => (j === i ? k : x)))}
            className={`rounded-lg border px-4 py-3 text-left text-base transition-colors ${answers[i] === k ? 'border-primary-600 bg-primary-50 font-medium text-primary-700' : 'border-line bg-surface hover:border-primary-300'}`}
          >
            {o}
          </button>
        ))}
      </div>
      <div className="flex gap-3">
        {i > 0 && (
          <button type="button" onClick={() => setI(i - 1)} className={buttonVariants({ variant: 'ghost', size: 'lg' })}>
            Back
          </button>
        )}
        <button type="button" disabled={pending} onClick={() => (last ? submit() : setI(i + 1))} className={buttonVariants({ size: 'lg', className: 'flex-1' })}>
          {last ? (pending ? 'Marking…' : 'Finish') : answers[i] === -1 ? 'Skip' : 'Next'}
        </button>
      </div>
    </div>
  );
}

const input = 'h-12 w-full rounded-lg border border-line bg-surface px-4 text-base text-ink focus:border-primary-500 focus:outline-none';

export function UnlockForm({ token }: { token: string }) {
  const [state, action] = useFormState(unlockReport, {});
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="token" value={token} />
      <input name="parentName" required minLength={2} placeholder="Your name (parent)" autoComplete="name" className={input} />
      <input name="phone" required type="tel" inputMode="tel" placeholder="WhatsApp number" autoComplete="tel" className={input} />
      <input name="email" type="email" placeholder="Email (optional)" autoComplete="email" className={input} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      {state.error && <p className="text-sm text-danger">{state.error}</p>}
      <button type="submit" className={buttonVariants({ size: 'lg' })}>
        See the report
      </button>
      <p className="text-xs text-ink-subtle">We&rsquo;ll use your number only to talk about your child&rsquo;s learning.</p>
    </form>
  );
}

/** Shares this report's link (the phone's share sheet, else copies it). */
export function ShareButton() {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={buttonVariants({ variant: 'secondary', size: 'lg' })}
      onClick={async () => {
        const url = window.location.href;
        if (navigator.share) await navigator.share({ title: 'Diagnostic report', url }).catch(() => {});
        else {
          await navigator.clipboard.writeText(url);
          setCopied(true);
        }
      }}
    >
      {copied ? 'Link copied' : 'Share report'}
    </button>
  );
}
