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
  'Hi, I’m Almo! Type any doubt and I’ll show you how to solve it.',
  'Or tap a topic below to watch a live class.',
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

type Beat = { action: 'walk' | 'look-left' | 'look-right' | 'bat' | 'chase' | 'jump' | 'closer' | 'idle'; ms: number };
// Almo's routine: walk, look left and right, bat the yarn ahead, chase it, hop, step towards you,
// swish his tail, and on again. Loops; he turns round at the edges of the screen.
const BEATS: Beat[] = [
  { action: 'walk', ms: 3600 },
  { action: 'look-left', ms: 1000 },
  { action: 'look-right', ms: 1000 },
  { action: 'bat', ms: 900 },
  { action: 'chase', ms: 2200 },
  { action: 'jump', ms: 700 },
  { action: 'walk', ms: 3000 },
  { action: 'bat', ms: 900 },
  { action: 'chase', ms: 2200 },
  { action: 'closer', ms: 1500 },
  { action: 'idle', ms: 1500 },
];
const SPEED = 4; // % of the screen width per second while walking
const MIN = 1;
const MAX = 72; // stays left of the corner guide

/**
 * Almo roams the whole page: he walks along the bottom of the screen as you scroll, plays with a
 * ball of yarn (bats it ahead, chases it), looks around, hops and swishes his tail. Tap him to
 * make him hop, tap the yarn to send it rolling. Stands still with reduced motion.
 */
export function AlmoRoam() {
  const [beat, setBeat] = useState(0);
  const [x, setX] = useState(4);
  const [dir, setDir] = useState<1 | -1>(1);
  const [ball, setBall] = useState(12);
  const [spins, setSpins] = useState(0);
  const [hop, setHop] = useState(false);
  const [still, setStill] = useState(false);

  useEffect(() => {
    setStill(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  useEffect(() => {
    if (!hop) return;
    const t = setTimeout(() => setHop(false), 700);
    return () => clearTimeout(t);
  }, [hop]);

  // Each beat reads where Almo and the yarn are when it starts, then moves them.
  useEffect(() => {
    if (still) return;
    const b = BEATS[beat]!;
    const clamp = (v: number) => Math.max(MIN, Math.min(MAX, v));
    if (b.action === 'walk') {
      const step = SPEED * (b.ms / 1000);
      const d = x + dir * step > MAX || x + dir * step < MIN ? ((-dir) as 1 | -1) : dir;
      setDir(d);
      setX(clamp(x + d * step));
      setBall(clamp(x + d * step + d * 7));
    } else if (b.action === 'bat') {
      // Bat the yarn ahead; at an edge, turn and bat it the other way.
      const d = ball + dir * 16 > MAX + 6 || ball + dir * 16 < MIN ? ((-dir) as 1 | -1) : dir;
      setDir(d);
      setBall(clamp(x + d * 22));
      setSpins((n) => n + 1);
    } else if (b.action === 'chase') {
      setX(clamp(ball - dir * 7));
    }
    const t = setTimeout(() => setBeat((n) => (n + 1) % BEATS.length), b.ms);
    return () => clearTimeout(t);
    // x, dir and ball are read at the start of each beat on purpose
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beat, still]);

  const b = BEATS[beat]!;
  const moving = b.action === 'walk' || b.action === 'chase';
  const jumping = b.action === 'jump' || hop;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-0" aria-hidden="true">
      {/* The yarn */}
      <button
        type="button"
        tabIndex={-1}
        onClick={() => {
          setBall((v) => Math.max(MIN, Math.min(MAX + 6, v + dir * 14)));
          setSpins((n) => n + 1);
        }}
        className="pointer-events-auto absolute bottom-1 left-0 h-7 w-7 sm:h-8 sm:w-8"
        style={{ left: `${ball}%`, transition: 'left 900ms cubic-bezier(0.22, 1, 0.36, 1)' }}
      >
        <svg viewBox="0 0 40 40" className="h-full w-full" style={{ transform: `rotate(${spins * 360 * dir}deg)`, transition: 'transform 900ms ease-out' }}>
          <circle cx="20" cy="20" r="17" fill="#FFB61E" stroke="#26235C" strokeWidth="3" />
          <path d="M7 14 Q20 22 33 12 M6 22 Q20 30 34 20 M12 32 Q22 24 30 34" fill="none" stroke="#FF6B5B" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      </button>
      {/* Almo */}
      <button
        type="button"
        tabIndex={-1}
        onClick={() => setHop(true)}
        className="pointer-events-auto absolute bottom-0 w-16 origin-bottom sm:w-20"
        style={{
          left: `${x}%`,
          transform: `scaleX(${dir}) scale(${b.action === 'closer' ? 1.3 : 1})`,
          transition: `left ${moving ? b.ms : 300}ms ${b.action === 'chase' ? 'ease-in-out' : 'linear'}, transform 500ms cubic-bezier(0.34, 1.56, 0.64, 1)`,
        }}
      >
        <div key={jumping ? `jump-${beat}-${hop}` : 'still'} className={cn(jumping && 'almo-jump')}>
          <Almo
            view="full"
            mood={jumping || b.action === 'bat' ? 'yay' : b.action === 'chase' ? 'keep-going' : 'hello'}
            walking={moving}
            swish={!moving}
            waving={b.action === 'bat'}
            look={b.action === 'look-left' ? { x: -dir, y: 0 } : b.action === 'look-right' ? { x: dir, y: 0 } : { x: dir * 0.7, y: 0.4 }}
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
