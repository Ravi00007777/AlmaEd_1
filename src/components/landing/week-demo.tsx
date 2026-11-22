'use client';

import { useRef, useState, type PointerEvent } from 'react';
import { cn } from '@/components/ui/cn';
import { GraduationCapIcon } from '@/components/ui/icons';

// A sample of what a parent sees on the dashboard: tap a day to see what happened, or open the
// test report to watch the score climb. Example data, labelled "Sample" on the card.
const WEEK = [
  { day: 'Mon', text: 'Live class · Quadratic equations', tone: 'class', more: 'Attended. Teacher’s note: “Factorising is solid now. Next: the formula.”' },
  { day: 'Tue', text: 'Assignment: 10 practice problems', tone: 'work', more: 'Handed in. 9 of 10 right; the one slip is circled with a hint.' },
  { day: 'Thu', text: 'Live class · Doubt-clearing', tone: 'class', more: 'Attended. Three doubts from the assignment, all cleared.' },
  { day: 'Sat', text: 'Weekly test · 82% (up from 71%)', tone: 'test', more: 'Best score yet. Open the test report to see the last four weeks.' },
  { day: 'Sun', text: 'Mentoring · Planning next week', tone: 'mentor', more: 'Next week: the quadratic formula and two timed practice sets.' },
] as const;

const SCORES = [
  { week: 'Wk 1', pct: 58 },
  { week: 'Wk 2', pct: 64 },
  { week: 'Wk 3', pct: 71 },
  { week: 'Wk 4', pct: 82 },
];

const toneClass = {
  class: 'bg-primary-50 text-primary-700 ring-primary-100',
  work: 'bg-surface-muted text-ink ring-line',
  test: 'bg-success-soft text-success ring-success/20',
  mentor: 'bg-accent-soft text-ink ring-accent/30',
} as const;

export function WeekDemo() {
  const [view, setView] = useState<'week' | 'report'>('week');
  const [open, setOpen] = useState<number | null>(3);
  const card = useRef<HTMLDivElement>(null);

  // Tilts a little towards a mouse pointer. Touch, pen and reduced motion leave it flat.
  const tilt = (e: PointerEvent) => {
    const el = card.current;
    if (!el || e.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(900px) rotateX(${(-y * 6).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg)`;
  };
  const flat = () => {
    if (card.current) card.current.style.transform = '';
  };

  return (
    <div
      ref={card}
      onPointerMove={tilt}
      onPointerLeave={flat}
      className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition-transform duration-200 ease-out"
    >
      <div className="flex items-center gap-3 border-b border-line px-4 py-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-50 text-primary-600">
          <GraduationCapIcon className="h-5 w-5" />
        </span>
        <div className="leading-tight">
          <p className="text-sm font-medium text-ink">Your child&rsquo;s week at AlmaEd</p>
          <p className="text-xs text-ink-subtle">Maths · Class 11 · with an IITian mentor</p>
        </div>
        <span className="ml-auto rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-ink-subtle">Sample</span>
      </div>

      <div className="flex gap-1 border-b border-line px-3 py-2">
        {(
          [
            ['week', 'This week'],
            ['report', 'Test report'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={view === key}
            onClick={() => setView(key)}
            className={cn(
              'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
              view === key ? 'bg-primary-50 text-primary-700' : 'text-ink-muted hover:bg-surface-muted hover:text-ink',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {view === 'week' ? (
        <ul className="flex flex-col gap-2.5 bg-canvas px-4 py-5">
          {WEEK.map((w, i) => (
            <li key={w.day} className="anim-rise" style={{ animationDelay: `${0.1 + i * 0.12}s` }}>
              <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)} className="flex w-full items-center gap-3 text-left">
                <span className="w-9 flex-none text-xs font-semibold text-ink-subtle">{w.day}</span>
                <span className={cn('flex-1 rounded-lg px-3 py-2 text-sm font-medium ring-1 ring-inset transition-shadow hover:shadow-sm', toneClass[w.tone])}>
                  {w.text}
                </span>
              </button>
              {open === i && <p className="anim-pop ml-12 mt-1.5 text-sm text-ink-muted">{w.more}</p>}
            </li>
          ))}
        </ul>
      ) : (
        <div className="bg-canvas px-4 py-5">
          <p className="text-sm font-medium text-ink">Weekly test scores</p>
          <p className="text-xs text-ink-subtle">Up 24 points in four weeks</p>
          <div className="mt-4 flex gap-4">
            {SCORES.map((s, i) => (
              <div key={s.week} className="flex flex-1 flex-col items-center gap-1.5">
                <span className="text-xs font-semibold tabular-nums text-ink">{s.pct}%</span>
                <div className="flex h-32 w-full items-end">
                  <div
                    className={cn('anim-grow-y w-full rounded-t-md', i === SCORES.length - 1 ? 'bg-primary-600' : 'bg-primary-100')}
                    style={{ height: `${s.pct}%`, animationDelay: `${i * 0.12}s` }}
                  />
                </div>
                <span className="text-xs text-ink-subtle">{s.week}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
