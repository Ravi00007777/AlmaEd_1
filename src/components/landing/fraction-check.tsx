'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { cn } from '@/components/ui/cn';
import { CHECKS, type CheckKind } from '@/lib/fraction-check';

// The before-and-after check in the Fractions class: one question at a time, big buttons, no right
// or wrong shown while answering (it measures, it doesn't teach). `onSubmit` saves the picks and
// returns the score; the end card shows it, and after the class, the change from before.
export function FractionCheck({
  kind,
  before,
  onSubmit,
  onDone,
  onSkip,
}: {
  kind: CheckKind;
  before?: number;
  onSubmit: (picks: number[]) => Promise<number | null>;
  onDone: (score: number | null) => void;
  onSkip?: () => void;
}) {
  const questions = CHECKS[kind];
  const [picks, setPicks] = useState<number[]>([]);
  const [score, setScore] = useState<number | null | undefined>(undefined);
  const q = questions[picks.length];

  const pick = async (i: number) => {
    const next = [...picks, i];
    setPicks(next);
    if (next.length === questions.length) setScore(await onSubmit(next).catch(() => null));
  };

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary-600">{kind === 'pre' ? 'Before we start' : 'After the class'}</p>
          <p className="text-lg font-semibold text-ink">{kind === 'pre' ? 'A quick check: 5 questions' : 'Show what you learned: 5 questions'}</p>
        </div>
        {q && (
          <div className="flex gap-1" aria-label={`Question ${picks.length + 1} of ${questions.length}`}>
            {questions.map((_, i) => (
              <span key={i} className={cn('h-2 w-6 rounded-full', i < picks.length ? 'bg-primary-600' : i === picks.length ? 'bg-primary-300' : 'bg-line')} />
            ))}
          </div>
        )}
      </div>

      <AnimatePresence mode="wait">
        {q ? (
          <motion.div key={q.id} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="flex flex-col gap-3">
            <p className="text-xl font-semibold leading-snug text-ink">{q.question}</p>
            <div className="grid gap-2 sm:grid-cols-3">
              {q.options.map((o, i) => (
                <button key={o} type="button" onClick={() => pick(i)} className="min-h-[56px] rounded-xl border-2 border-line-strong bg-surface px-4 text-lg font-semibold text-ink hover:border-primary-600 active:scale-95">
                  {o}
                </button>
              ))}
            </div>
            {kind === 'pre' && picks.length === 0 && onSkip && (
              <button type="button" onClick={onSkip} className="self-start text-sm font-medium text-ink-muted underline-offset-2 hover:underline">
                Skip the check and start the class
              </button>
            )}
          </motion.div>
        ) : (
          <motion.div key="done" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center gap-3 py-4 text-center">
            {score === undefined ? (
              <p className="text-ink-muted">Checking your answers…</p>
            ) : (
              <>
                <p className="text-4xl font-black text-primary-700">{score ?? '–'}/5</p>
                <p className="text-ink">
                  {kind === 'pre'
                    ? 'Thanks! Now let us learn fractions together.'
                    : before !== undefined && score !== null
                      ? score > before
                        ? `You went from ${before}/5 to ${score}/5. Super progress!`
                        : `Before the class you had ${before}/5. Well done for finishing the class!`
                      : 'Well done for finishing the class!'}
                </p>
                <button type="button" onClick={() => onDone(score ?? null)} className="min-h-[48px] rounded-xl bg-primary-600 px-6 font-semibold text-white">
                  {kind === 'pre' ? 'Start the class' : 'Finish'}
                </button>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
