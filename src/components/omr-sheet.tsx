'use client';

import { useEffect, useRef, useState } from 'react';
import { submitOmrTest } from '@/lib/omr-actions';
import { OPTIONS, type KeyItem } from '@/lib/omr';
import { buttonVariants } from '@/components/ui/button';

const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** The bubble sheet: one row per question, a countdown, and a hand-in when time runs out. Gets only each question's kind, never the key. */
export function OmrSheet({ testId, kinds, endsAt }: { testId: string; kinds: KeyItem['kind'][]; endsAt: number }) {
  const form = useRef<HTMLFormElement>(null);
  const [left, setLeft] = useState(endsAt - Date.now());
  useEffect(() => {
    const t = setInterval(() => {
      const ms = endsAt - Date.now();
      setLeft(ms);
      if (ms <= 0) {
        clearInterval(t);
        form.current?.requestSubmit();
      }
    }, 1000);
    return () => clearInterval(t);
  }, [endsAt]);

  return (
    <form ref={form} action={submitOmrTest} className="flex flex-col gap-4">
      <input type="hidden" name="testId" value={testId} />
      <div className="sticky top-0 z-10 flex items-center justify-between rounded-md border border-line bg-surface px-4 py-2 text-sm">
        <span className="text-ink-muted">Time left</span>
        <span className={`font-semibold tabular-nums ${left < 5 * 60_000 ? 'text-danger' : 'text-ink'}`}>{clock(left)}</span>
      </div>
      <ol className="flex flex-col divide-y divide-line rounded-md border border-line">
        {kinds.map((kind, i) => (
          <li key={i} className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm">
            <span className="w-8 font-medium tabular-nums text-ink">{i + 1}</span>
            {kind === 'number' ? (
              <input name={`q${i}`} inputMode="decimal" maxLength={20} aria-label={`Answer ${i + 1}`} className="h-8 w-28 rounded border border-line-strong bg-surface px-2 text-ink focus:border-primary-500 focus:outline-none" />
            ) : (
              <span className="flex gap-2">
                {OPTIONS.map((o) => (
                  <label key={o} className="cursor-pointer">
                    <input type={kind === 'one' ? 'radio' : 'checkbox'} name={`q${i}`} value={o} className="peer sr-only" />
                    <span className="flex h-8 w-8 items-center justify-center rounded-full border border-line-strong text-xs font-medium text-ink-muted peer-checked:border-primary-600 peer-checked:bg-primary-600 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-primary-500">
                      {o}
                    </span>
                  </label>
                ))}
              </span>
            )}
            <span className="text-xs text-ink-subtle">{kind === 'many' ? 'one or more' : kind === 'number' ? 'number' : ''}</span>
          </li>
        ))}
      </ol>
      <button type="submit" className={buttonVariants({ className: 'self-start' })}>
        Hand in
      </button>
    </form>
  );
}
