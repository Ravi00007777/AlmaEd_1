'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { cn } from '@/components/ui/cn';
import { Almo, AlmoBadge, type AlmoMood } from './almo';

/** Where the pointer is relative to an element, each axis -1..1: for eyes that follow the cursor. */
export function useLook(ref: RefObject<HTMLElement>) {
  const [look, setLook] = useState<{ x: number; y: number }>();
  useEffect(() => {
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = ref.current?.getBoundingClientRect();
        if (!r) return;
        const x = (e.clientX - (r.left + r.width / 2)) / 320;
        const y = (e.clientY - (r.top + r.height * 0.35)) / 260;
        setLook({ x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)) });
      });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(frame);
    };
  }, [ref]);
  return look;
}

const TIPS = [
  'Hi, I’m Almo! Type any doubt and watch it get taught.',
  'Try asking me about Newton’s laws!',
  'Stuck on a formula? Ask away, I love questions.',
  'Psst… tap “Tap to hear the class” to hear us talk.',
];

/** Almo by the ask box: thinks while you type, cheers when your lesson starts, tap for a tip. */
export function AskAlmo({ mood, say }: { mood: AlmoMood; say?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const look = useLook(ref);
  const [tip, setTip] = useState(0);
  const [waving, setWaving] = useState(false);
  const [bubble, setBubble] = useState<string | undefined>(TIPS[0]);

  useEffect(() => {
    if (say) setBubble(say);
  }, [say]);
  useEffect(() => {
    if (!waving) return;
    const t = setTimeout(() => setWaving(false), 1800);
    return () => clearTimeout(t);
  }, [waving]);

  return (
    <div className="relative flex items-end gap-2">
      <button
        ref={ref}
        type="button"
        aria-label="Almo, the AlmaED mascot. Tap for a tip"
        onClick={() => {
          const next = (tip + 1) % TIPS.length;
          setTip(next);
          setBubble(TIPS[next]);
          setWaving(true);
        }}
        className="w-24 flex-none rounded-2xl transition-transform hover:-translate-y-1 focus-visible:outline-offset-4 sm:w-28"
      >
        <Almo view="full" mood={mood} look={mood === 'hmm' ? undefined : look} waving={waving} className="w-full" />
      </button>
      {bubble && (
        <p
          key={bubble}
          aria-live="polite"
          className="anim-pop relative mb-12 max-w-[15rem] rounded-2xl rounded-bl-sm border-2 border-[#26235C] bg-white px-3 py-2 text-sm font-medium text-[#26235C] shadow-sm"
        >
          {bubble}
        </p>
      )}
    </div>
  );
}

type Beat = { action: 'walk' | 'look-left' | 'look-right' | 'jump' | 'idle' | 'closer'; ms: number };
// One stroll: walk, stop and look left and right, hop, step towards you, swish the tail, walk on.
// Loops, turning round at the edges.
const BEATS: Beat[] = [
  { action: 'walk', ms: 4200 },
  { action: 'look-left', ms: 1100 },
  { action: 'look-right', ms: 1100 },
  { action: 'walk', ms: 3000 },
  { action: 'jump', ms: 700 },
  { action: 'walk', ms: 3600 },
  { action: 'closer', ms: 1600 },
  { action: 'idle', ms: 1600 },
];
const SPEED = 5; // % of the width per second

/** Almo strolling along the bottom of the hero, like someone walking through a background video. */
export function AlmoStroll() {
  const [beat, setBeat] = useState(0);
  const [x, setX] = useState(8);
  const [dir, setDir] = useState<1 | -1>(1);
  const [hop, setHop] = useState(false);
  const reduced = useRef(false);

  useEffect(() => {
    reduced.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  useEffect(() => {
    if (!hop) return;
    const t = setTimeout(() => setHop(false), 700);
    return () => clearTimeout(t);
  }, [hop]);

  useEffect(() => {
    if (reduced.current) return;
    const b = BEATS[beat]!;
    if (b.action === 'walk') {
      // At an edge he turns round and walks the other way.
      const step = SPEED * (b.ms / 1000);
      const d = x + dir * step > 88 || x + dir * step < 2 ? (-dir as 1 | -1) : dir;
      setDir(d);
      setX(Math.max(2, Math.min(88, x + d * step)));
    }
    const t = setTimeout(() => setBeat((n) => (n + 1) % BEATS.length), b.ms);
    return () => clearTimeout(t);
    // x and dir are read at the start of each beat on purpose
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beat]);

  const b = BEATS[beat]!;
  const walking = b.action === 'walk';
  return (
    <div
      className="pointer-events-none absolute bottom-2 left-0 z-20 w-full"
      style={{ transform: `translateX(${x}%)`, transition: walking ? `transform ${b.ms}ms linear` : 'none' }}
      aria-hidden="true"
    >
      <button
        type="button"
        tabIndex={-1}
        onClick={() => setHop(true)}
        className="pointer-events-auto block w-20 origin-bottom sm:w-24"
        style={{ transform: `scaleX(${dir}) scale(${b.action === 'closer' ? 1.3 : 1})`, transition: 'transform 600ms cubic-bezier(0.34, 1.56, 0.64, 1)' }}
      >
        <div key={b.action === 'jump' || hop ? `jump-${beat}-${hop}` : 'still'} className={cn((b.action === 'jump' || hop) && 'almo-jump')}>
          <Almo
            view="full"
            mood={b.action === 'jump' || hop ? 'yay' : 'hello'}
            walking={walking}
            swish={!walking}
            look={b.action === 'look-left' ? { x: -dir, y: 0 } : b.action === 'look-right' ? { x: dir, y: 0 } : { x: dir * 0.6, y: 0.2 }}
            className="w-full"
          />
        </div>
      </button>
    </div>
  );
}

const SECTIONS: { id: string; mood: AlmoMood; line: string }[] = [
  { id: 'how-we-teach', mood: 'hello', line: 'Every week: live classes, practice, a test, doubt help and mentoring.' },
  { id: 'why-almaed', mood: 'yay', line: 'My mentor has been through JEE. They know the road.' },
  { id: 'parents', mood: 'hello', line: 'Parents see the class plan and assignments too.' },
  { id: 'contact', mood: 'yay', line: 'Say hi! We’ll match you with the right mentor.' },
];

/** A small Almo badge in the corner that says a line for each section; tap to go back and ask. */
export function AlmoCorner() {
  const [current, setCurrent] = useState<(typeof SECTIONS)[number]>();
  const [showLine, setShowLine] = useState(false);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!visible) return;
        const s = SECTIONS.find((x) => x.id === visible.target.id);
        if (s) setCurrent(s);
      },
      { threshold: [0.35, 0.6] },
    );
    SECTIONS.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) io.observe(el);
    });
    const onScroll = () => {
      if (window.scrollY < window.innerHeight * 0.6) setCurrent(undefined);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  useEffect(() => {
    if (!current) return;
    setShowLine(true);
    const t = setTimeout(() => setShowLine(false), 5000);
    return () => clearTimeout(t);
  }, [current]);

  if (!current) return null;
  return (
    <div className="fixed bottom-4 right-4 z-40 flex items-end gap-2">
      {showLine && (
        <p key={current.id} className="anim-pop mb-3 hidden max-w-[16rem] rounded-2xl rounded-br-sm border-2 border-[#26235C] bg-white px-3 py-2 text-sm font-medium text-[#26235C] shadow-md sm:block">
          {current.line}
        </p>
      )}
      <button
        type="button"
        aria-label="Almo: back to ask a doubt"
        onClick={() => {
          // Focus first, so typing goes straight into the box while it scrolls into view.
          const box = document.querySelector<HTMLInputElement>('input[aria-label="Ask a doubt"]');
          box?.focus({ preventScroll: true });
          box?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }}
        className="anim-pop block h-16 w-16 rounded-full shadow-lg transition-transform hover:scale-105"
      >
        <AlmoBadge mood={current.mood} className="h-full w-full" />
      </button>
    </div>
  );
}
