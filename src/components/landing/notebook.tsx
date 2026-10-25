'use client';

import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Patrick_Hand } from 'next/font/google';
import { animate, motion, useMotionValue, useReducedMotion, useTransform, type PanInfo } from 'motion/react';
import { cn } from '@/components/ui/cn';
import { Picture } from './video-call';
import { notebookPages, type Lesson, type NotebookPage as Page } from './lessons';

// The class notes as a book: one page per part of the lesson (its goal, the board's working, the
// pictures and a "try it" question), turned like paper. Drag a page to the left to turn it (a quick
// flick is enough), drag right or tap Back to turn one back, or use the arrow keys. Inspired by
// MengTo's sketchbook, written from scratch: a page hinges on its left edge with a shading wash that
// follows the turn. Reduced motion just swaps pages.

const handwriting = Patrick_Hand({ subsets: ['latin'], weight: '400', display: 'swap' });

function Sheet({ page, number, total }: { page: Page; number: number; total: number }) {
  const [shown, setShown] = useState<number[]>([]);
  return (
    <div
      className="absolute inset-0 flex flex-col overflow-hidden rounded-r-2xl rounded-l-md bg-[#fffdf6] shadow-lg ring-1 ring-line"
      style={{
        // Ruled lines and a margin, like an exercise book.
        backgroundImage:
          'linear-gradient(90deg, transparent 2.6rem, rgb(var(--primary-200)) 2.6rem, rgb(var(--primary-200)) calc(2.6rem + 1px), transparent calc(2.6rem + 1px)), repeating-linear-gradient(transparent 0 1.75rem, rgb(var(--primary-100)) 1.75rem calc(1.75rem + 1px))',
      }}
    >
      <div className="flex-1 overflow-y-auto py-5 pl-14 pr-5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-primary-600">
          Part {number} of {total}
        </p>
        <h3 className="mt-1 text-xl font-bold leading-tight text-ink">{page.title}</h3>
        {page.goal && <p className="mt-2 text-sm text-ink-muted">{page.goal}</p>}
        <ul className={cn(handwriting.className, 'mt-3 flex flex-col text-[22px] leading-[1.75rem] text-ink')}>
          {page.board.map((b, i) => (
            <li key={i}>{b}</li>
          ))}
        </ul>
        {page.pics.length > 0 && (
          <div className="mt-3 flex flex-wrap items-end gap-3" aria-hidden="true">
            {page.pics.map((p, i) => (
              <Picture key={i} pic={p} />
            ))}
          </div>
        )}
        {page.tries.map((t, i) => (
          <div key={i} className="mt-4 rounded-xl bg-accent-soft p-3 text-sm">
            <p className="font-semibold text-ink">Try it: {t.question}</p>
            {shown.includes(i) ? (
              <p className="mt-1 text-success">Answer: {t.quiz.options[t.quiz.answer]}</p>
            ) : (
              <button type="button" onClick={() => setShown((s) => [...s, i])} className="mt-1 min-h-[44px] font-semibold text-primary-700 underline-offset-2 hover:underline">
                Show the answer
              </button>
            )}
          </div>
        ))}
      </div>
      <p className="pb-2 text-center text-xs text-ink-subtle">{number}</p>
    </div>
  );
}

export function ClassNotebook({ lesson, className }: { lesson: Lesson; className?: string }) {
  const pages = useMemo(() => notebookPages(lesson), [lesson]);
  const reduce = useReducedMotion();
  const [at, setAt] = useState(0);
  // The leaf being turned: `at` going forward (0 → -180°), or the previous page coming back.
  const [back, setBack] = useState(false);
  const angle = useMotionValue(0);
  const shade = useTransform(angle, [-180, -90, 0], [0, 0.35, 0]);
  const [busy, setBusy] = useState(false);

  const settle = (to: number, done?: () => void) => {
    setBusy(true);
    animate(angle, to, reduce ? { duration: 0 } : { type: 'spring', stiffness: 140, damping: 22 }).then(() => {
      done?.();
      setBack(false);
      setBusy(false);
    });
  };
  // The new page lies flat in the same paint as it replaces the turned one (no flash of the old page).
  useLayoutEffect(() => angle.set(0), [at, angle]);
  const next = () => !busy && at < pages.length - 1 && settle(-180, () => setAt((a) => a + 1));
  const prev = () => {
    if (busy || at === 0) return;
    angle.set(-180);
    setBack(true);
    requestAnimationFrame(() => settle(0, () => setAt((a) => a - 1)));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === 'ArrowRight') next();
      if (e.key === 'ArrowLeft') prev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const onDrag = (_: unknown, info: PanInfo) => {
    if (back || busy) return;
    if (info.offset.x < 0 && at < pages.length - 1) angle.set(Math.max(-180, (info.offset.x / 320) * 180));
  };
  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (back || busy) return;
    if (info.offset.x > 60 || info.velocity.x > 500) return prev();
    const turned = angle.get() < -70 || info.velocity.x < -500;
    if (turned && at < pages.length - 1) settle(-180, () => setAt((a) => a + 1));
    else settle(0);
  };

  const leaf = back ? at - 1 : at; // the page on the turning leaf
  const under = back ? at : at + 1; // the page underneath it

  return (
    <div className={cn('flex flex-col items-center gap-3', className)}>
      <div className="relative aspect-[3/4] w-full max-w-md" style={{ perspective: '1600px' }} role="region" aria-roledescription="book" aria-label={`Class notes: ${lesson.title}`}>
        {/* The spine's shadow, so the pages sit in a book */}
        <div className="absolute inset-y-2 -left-1 w-3 rounded-l-md bg-primary-900/80 shadow" aria-hidden="true" />
        {pages[under] && (
          <div className="absolute inset-0" aria-hidden="true">
            <Sheet page={pages[under]} number={under + 1} total={pages.length} />
          </div>
        )}
        <motion.div
          key={`${leaf}-${back}`}
          className="absolute inset-0 cursor-grab touch-pan-y active:cursor-grabbing"
          style={{ rotateY: angle, transformOrigin: 'left center', transformStyle: 'preserve-3d', backfaceVisibility: 'hidden' }}
          drag={reduce ? false : 'x'}
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0}
          dragMomentum={false}
          onDrag={onDrag}
          onDragEnd={onDragEnd}
          aria-live="polite"
        >
          <Sheet page={pages[leaf]!} number={leaf + 1} total={pages.length} />
          {/* The light falling off the page as it lifts */}
          <motion.div className="pointer-events-none absolute inset-0 rounded-r-2xl bg-gradient-to-l from-ink to-transparent" style={{ opacity: shade }} />
        </motion.div>
      </div>

      <div className="flex items-center gap-3">
        <button type="button" onClick={prev} disabled={at === 0} className="min-h-[44px] rounded-lg border border-line-strong px-4 text-sm font-semibold text-ink disabled:opacity-40">
          ← Back
        </button>
        <span className="text-sm text-ink-muted">
          Page {at + 1} of {pages.length}
        </span>
        <button type="button" onClick={next} disabled={at === pages.length - 1} className="min-h-[44px] rounded-lg bg-primary-600 px-4 text-sm font-semibold text-white disabled:opacity-40">
          Next →
        </button>
      </div>
      <p className="text-xs text-ink-subtle">Drag the page to turn it, or use the arrow keys.</p>
    </div>
  );
}
