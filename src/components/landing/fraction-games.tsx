'use client';

import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { cn } from '@/components/ui/cn';
import { Almo, type AlmoMood } from './almo';
import { CLASS_VOICE, voiceFile } from './lessons';
import type { Lang } from '@/lib/lang';

// The class's language (Hindi, Hinglish or English): every scene's lines follow it.
const LangCtx = createContext<Lang>('en');
function useLines<T>(id: GameId, round: Round) {
  return roundLinesIn(id, round, useContext(LangCtx)) as unknown as T;
}
import { clipProgress, playClip, sayOnDevice, type Playing } from './device-voice';
import { breakIntro, gameDone, gameText, roundLinesIn, GAMES, compareAnswer, compareLines, halfAnswer, halfLines, roundLines, twinOf, twinsLines, wholeLines, wholeMissing, jumpLines, jumpTicks, pizzaLines, shareLines, sharePieces, type Game, type GameId, type Round } from '@/lib/fraction-games';

// Almo's fraction games for the student AI class: Pizza Party (equal parts), Chocolate Share (a
// fraction of a collection) and Ant Jump (the number line). Almo says each step (the class's
// recorded voice, else the device's), hints after a wrong try and cheers a right one. Each scene sits
// on a tilted 3D stage. `onRound` reports a finished round (for saving); doubts are asked beside it.

// Resolves when the line ends: true if it was still Almo's line then, false if an action cut it off.
type Say = (text: string) => Promise<boolean>;
export type RoundResult = { game: GameId; round: number; tries: number };

/**
 * Almo's voice in the games, kept in step with the play: a new line (the child acted) cuts off the one
 * being said instead of queueing behind it, and the speech bubble writes itself out as the voice goes.
 */
export function useAlmo(sound: boolean) {
  const [line, setLine] = useState('');
  const [shown, setShown] = useState(1); // share of the line written out so far
  const [talking, setTalking] = useState(false);
  const turn = useRef(0);
  const stop = useRef<() => void>(() => {});
  useEffect(() => () => stop.current(), []);

  const say: Say = (text) => {
    stop.current();
    const mine = ++turn.current;
    const current = () => mine === turn.current;
    setLine(text);
    setShown(0);
    const url = voiceFile({ who: 'mentor', text }, CLASS_VOICE);
    // The bubble follows the recorded clip; for the device voice (or no sound), a speaking pace.
    let t0 = performance.now();
    let frame = 0;
    const tick = () => {
      if (!current()) return;
      setShown(Math.min(1, clipProgress(url) ?? (performance.now() - t0) / (text.length * 60)));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const finish = () => {
      cancelAnimationFrame(frame);
      if (current()) {
        setShown(1);
        setTalking(false);
      }
      return current();
    };
    if (!sound) {
      let timer: ReturnType<typeof setTimeout>;
      stop.current = () => clearTimeout(timer);
      return new Promise((r) => (timer = setTimeout(() => r(finish()), text.length * 60 + 400)));
    }
    setTalking(true);
    const clip = playClip(url);
    let device: Playing | null = null;
    stop.current = () => {
      clip.stop();
      device?.stop();
      cancelAnimationFrame(frame);
    };
    return clip.done
      .then((r) => {
        if (r === 'ok' || !current()) return;
        t0 = performance.now();
        device = sayOnDevice(text, 'mentor');
        return device.done;
      })
      .then(finish);
  };
  // Leaving a game: Almo stops mid-word rather than talking over what comes next.
  const hush = () => {
    stop.current();
    turn.current++;
    setTalking(false);
  };
  // Back to the game list: the bubble goes back to its greeting too.
  const clear = () => {
    hush();
    setLine('');
  };
  return { line, shown, talking, say, hush, clear };
}

/** Bursts of plum and gold when a round is won. */
export function Confetti({ burst }: { burst: number }) {
  const reduce = useReducedMotion();
  if (!burst || reduce) return null;
  return (
    <div key={burst} className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * Math.PI * 2;
        return (
          <motion.span
            key={i}
            className={cn('absolute left-1/2 top-1/2 h-2.5 w-2.5 rounded-sm', i % 3 === 0 ? 'bg-accent-bright' : i % 3 === 1 ? 'bg-primary-600' : 'bg-success')}
            initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
            animate={{ x: Math.cos(a) * 160, y: Math.sin(a) * 120 + 60, opacity: 0, rotate: 360 }}
            transition={{ duration: 1.1, ease: 'easeOut' }}
          />
        );
      })}
    </div>
  );
}

/** A tilted stage: the scene lies on a table seen from above and in front. */
function Stage({ children, tilt = 48, height = 'h-64 sm:h-72' }: { children: React.ReactNode; tilt?: number; height?: string }) {
  return (
    <div className={cn('relative flex items-center justify-center', height)} style={{ perspective: '900px' }}>
      <div className="absolute bottom-6 h-10 w-3/4 rounded-[50%] bg-ink/10 blur-md" aria-hidden="true" />
      <motion.div
        initial={{ rotateX: 0, scale: 0.9, opacity: 0 }}
        animate={{ rotateX: tilt, scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 120, damping: 16 }}
        style={{ transformStyle: 'preserve-3d' }}
      >
        {children}
      </motion.div>
    </div>
  );
}

// ---- Pizza Party ----

function wedge(i: number, parts: number, r: number) {
  const a0 = (i / parts) * Math.PI * 2 - Math.PI / 2;
  const a1 = ((i + 1) / parts) * Math.PI * 2 - Math.PI / 2;
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M0 0 L${r * Math.cos(a0)} ${r * Math.sin(a0)} A${r} ${r} 0 ${large} 1 ${r * Math.cos(a1)} ${r * Math.sin(a1)} Z`;
}

function Pizza({ round, say, onWin }: { round: Round; say: Say; onWin: (tries: number) => void }) {
  const lines = useLines<ReturnType<typeof pizzaLines>>('pizza', round);
  const [cut, setCut] = useState<number | null>(null);
  const [served, setServed] = useState<number[]>([]);
  const [tries, setTries] = useState(0);
  const parts = cut ?? 1;

  const pickCut = (n: number) => {
    if (n !== round.d) {
      setTries((t) => t + 1);
      return say(lines.cutHint);
    }
    setCut(n);
    say(lines.serve);
  };
  const check = () => {
    if (served.length === round.n) return onWin(tries);
    setTries((t) => t + 1);
    say(lines.serveHint);
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <Stage>
        <svg viewBox="-120 -120 240 240" className="h-56 w-56 overflow-visible drop-shadow-[0_14px_0_rgba(146,64,14,0.55)] sm:h-64 sm:w-64">
          <circle r="112" fill="#d97706" />
          <circle r="100" fill="#fcd34d" />
          {Array.from({ length: parts }, (_, i) => {
            const mid = ((i + 0.5) / parts) * Math.PI * 2 - Math.PI / 2;
            const on = served.includes(i);
            return (
              <motion.g
                key={`${parts}-${i}`}
                animate={on ? { x: Math.cos(mid) * 16, y: Math.sin(mid) * 16 } : { x: 0, y: 0 }}
                transition={{ type: 'spring', stiffness: 300, damping: 18 }}
                onClick={() => cut && setServed((s) => (on ? s.filter((x) => x !== i) : [...s, i]))}
                className={cut ? 'cursor-pointer' : undefined}
                role={cut ? 'button' : undefined}
                aria-label={cut ? `Slice ${i + 1}${on ? ', served' : ''}` : undefined}
                aria-pressed={cut ? on : undefined}
              >
                <path d={wedge(i, parts, 100)} fill={on ? '#fbbf24' : '#fde68a'} stroke="#b45309" strokeWidth={parts > 1 ? 2.5 : 0} />
                {[0.45, 0.72].map((f) => (
                  <circle key={f} cx={Math.cos(mid) * 100 * f} cy={Math.sin(mid) * 100 * f} r={parts > 6 ? 6 : 8} fill="#b91c1c" />
                ))}
              </motion.g>
            );
          })}
        </svg>
      </Stage>
      {!cut ? (
        <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="How many equal slices?">
          {[2, 3, 4, 6, 8].map((n) => (
            <button key={n} type="button" onClick={() => pickCut(n)} className="min-h-[44px] min-w-[52px] rounded-xl border-2 border-line-strong bg-surface px-3 text-lg font-semibold text-ink hover:border-primary-600 active:scale-95">
              {n}
            </button>
          ))}
        </div>
      ) : (
        <button type="button" onClick={check} className="min-h-[44px] rounded-xl bg-primary-600 px-6 font-semibold text-white active:scale-95">
          Serve {served.length} of {parts}
        </button>
      )}
    </div>
  );
}

// ---- Chocolate Share ----

function Chocolate({ round, say, onWin }: { round: Round; say: Say; onWin: (tries: number) => void }) {
  const lines = useLines<ReturnType<typeof shareLines>>('share', round);
  const pieces = round.pieces ?? round.d;
  const cols = pieces % 4 === 0 ? 4 : pieces % 5 === 0 ? 5 : 3;
  const [picked, setPicked] = useState<number[]>([]);
  const [tries, setTries] = useState(0);
  const check = () => {
    if (picked.length === sharePieces(round)) return onWin(tries);
    setTries((t) => t + 1);
    say(lines.hint);
  };
  return (
    <div className="flex flex-col items-center gap-4">
      <Stage tilt={38}>
        <div className="grid gap-1.5 rounded-lg bg-[#3b1d0f] p-2 shadow-[0_12px_0_#24110a]" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, transformStyle: 'preserve-3d' }}>
          {Array.from({ length: pieces }, (_, i) => {
            const on = picked.includes(i);
            return (
              <motion.button
                key={i}
                type="button"
                aria-label={`Piece ${i + 1}${on ? ', given to Riya' : ''}`}
                aria-pressed={on}
                onClick={() => setPicked((p) => (on ? p.filter((x) => x !== i) : [...p, i]))}
                animate={on ? { z: 30, y: -10 } : { z: 0, y: 0 }}
                transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                className={cn(
                  'h-12 w-12 rounded-md shadow-[inset_0_-5px_0_rgba(0,0,0,0.35),inset_0_3px_0_rgba(255,255,255,0.15)] sm:h-14 sm:w-14',
                  on ? 'bg-[#a0522d] ring-2 ring-accent-bright' : 'bg-[#6b3416]',
                )}
              />
            );
          })}
        </div>
      </Stage>
      <button type="button" onClick={check} className="min-h-[44px] rounded-xl bg-primary-600 px-6 font-semibold text-white active:scale-95">
        Give {picked.length} to Riya
      </button>
    </div>
  );
}

// ---- Ant Jump ----

function Ant() {
  return (
    <svg viewBox="0 0 40 26" className="h-8 w-12" aria-hidden="true">
      <g stroke="#1f2937" strokeWidth="1.6" strokeLinecap="round">
        <path d="M14 15 9 23M20 15l0 9M26 15l5 8M14 14 8 7M30 9l6-6M33 9l6-3" fill="none" />
      </g>
      <circle cx="10" cy="14" r="6" fill="#1f2937" />
      <circle cx="20" cy="14" r="4.5" fill="#1f2937" />
      <circle cx="29" cy="11" r="5" fill="#1f2937" />
      <circle cx="31" cy="9.5" r="1.3" fill="#fff" />
    </svg>
  );
}

function Jump({ round, say, onWin }: { round: Round; say: Say; onWin: (tries: number) => void }) {
  const lines = useLines<ReturnType<typeof jumpLines>>('jump', round);
  const ticks = jumpTicks(round);
  const [at, setAt] = useState(0);
  const [tries, setTries] = useState(0);
  const W = 300;
  const x = (i: number) => (i / ticks) * W;
  // Almo speaks once the ant has landed (the hop takes 0.6 s), so the words match what is seen.
  const hop = (i: number) => {
    setAt(i);
    if (i !== round.n) setTries((t) => t + 1);
    setTimeout(() => (i === round.n ? onWin(tries) : say(lines.hint)), 650);
  };
  return (
    <div className="flex flex-col items-center gap-4">
      <Stage tilt={28}>
        <div className="relative rounded-2xl bg-[#ecfccb] px-8 pb-10 pt-14 shadow-[0_12px_0_#a3c97a]" style={{ width: W + 64 }}>
          <motion.div className="absolute top-3" style={{ left: 32 - 24 }} animate={{ x: x(at), y: [0, -34, 0] }} transition={{ x: { duration: 0.6, ease: 'easeInOut' }, y: { duration: 0.6, times: [0, 0.5, 1] } }}>
            <Ant />
          </motion.div>
          <svg viewBox={`0 -14 ${W} 44`} width={W} className="overflow-visible">
            <line x1="0" y1="0" x2={W} y2="0" stroke="#3f6212" strokeWidth="3" strokeLinecap="round" />
            {Array.from({ length: ticks + 1 }, (_, i) => (
              <g key={i}>
                <line x1={x(i)} y1="-7" x2={x(i)} y2="7" stroke="#3f6212" strokeWidth={i % round.d === 0 ? 3 : 2} />
                {i % round.d === 0 && (
                  <text x={x(i)} y="24" textAnchor="middle" className="fill-ink text-[11px] font-semibold">
                    {i / round.d}
                  </text>
                )}
              </g>
            ))}
          </svg>
          <div className="absolute inset-x-8 top-12 h-10">
            {Array.from({ length: ticks + 1 }, (_, i) => (
              <button key={i} type="button" onClick={() => hop(i)} aria-label={`Hop to ${i} of ${round.d}`} className="absolute h-10 w-7 -translate-x-1/2 rounded-full hover:bg-lime-300/60" style={{ left: x(i) }} />
            ))}
          </div>
        </div>
      </Stage>
      <p className="text-sm text-ink-muted">Tap a mark on the line to hop there.</p>
    </div>
  );
}

function GameIcon({ id }: { id: GameId }) {
  if (id === 'jump') return <Ant />;
  if (id === 'compare' || id === 'twins' || id === 'half' || id === 'whole')
    return (
      <svg viewBox="0 0 40 26" className="h-8 w-12" aria-hidden="true">
        <rect x="1" y="2" width="38" height="9" rx="2" fill="#3b1d0f" />
        <rect x="2.5" y="3.5" width={id === 'twins' ? 17 : 23} height="6" rx="1" fill="#8b4513" />
        <rect x="1" y="15" width="38" height="9" rx="2" fill="#3b1d0f" />
        <rect x="2.5" y="16.5" width="17" height="6" rx="1" fill="#8b4513" />
      </svg>
    );
  if (id === 'share')
    return (
      <svg viewBox="0 0 40 26" className="h-8 w-12" aria-hidden="true">
        <rect x="1" y="1" width="38" height="24" rx="3" fill="#3b1d0f" />
        {[0, 1, 2].map((c) => [0, 1].map((r) => <rect key={`${c}${r}`} x={3 + c * 12} y={3 + r * 11} width="10" height="9" rx="1.5" fill={c === 0 ? '#a0522d' : '#6b3416'} />))}
      </svg>
    );
  return (
    <svg viewBox="-13 -13 26 26" className="h-8 w-8" aria-hidden="true">
      <circle r="12.5" fill="#d97706" />
      <circle r="11" fill="#fde68a" />
      <path d={wedge(0, 4, 11)} fill="#fbbf24" stroke="#b45309" />
      <circle cx="3" cy="-6" r="1.8" fill="#b91c1c" />
      <circle cx="-5" cy="4" r="1.8" fill="#b91c1c" />
    </svg>
  );
}

// ---- A chocolate bar showing a fraction (Bigger or Smaller, Fraction Twins) ----

/** `d` equal boxes across one fixed width (so bars compare fairly), the first `n` coloured, filling in turn. */
function FracBar({ n, d, width = 300 }: { n: number; d: number; width?: number }) {
  const wholes = Math.max(1, Math.ceil(n / d));
  return (
    <div className="flex flex-col gap-1.5">
      {Array.from({ length: wholes }, (_, w) => (
        <div key={w} className="flex h-14 overflow-hidden rounded-md bg-[#3b1d0f] p-1 shadow-[0_8px_0_#24110a]" style={{ width }}>
          {Array.from({ length: d }, (_, i) => {
            const on = w * d + i < n;
            return (
              <motion.span
                key={i}
                className="mx-[1px] flex-1 rounded-sm shadow-[inset_0_-4px_0_rgba(0,0,0,0.3)]"
                initial={{ backgroundColor: '#e9d5c0' }}
                animate={{ backgroundColor: on ? '#8b4513' : '#e9d5c0' }}
                transition={{ delay: 0.15 + (w * d + i) * 0.08, duration: 0.25 }}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}

function Compare({ round, say, onWin }: { round: Round; say: Say; onWin: (tries: number) => void }) {
  const lines = useLines<ReturnType<typeof compareLines>>('compare', round);
  const [m, e] = round.other ?? [0, 1];
  const [tries, setTries] = useState(0);
  const pick = (choice: 'first' | 'second' | 'same') => {
    if (choice === compareAnswer(round)) return onWin(tries);
    setTries((t) => t + 1);
    say(lines.hint);
  };
  const card = (which: 'first' | 'second', a: number, b: number) => (
    <motion.button
      type="button"
      onClick={() => pick(which)}
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.96 }}
      aria-label={`${a} over ${b}`}
      className="flex flex-col items-center gap-3 rounded-2xl bg-surface p-4 shadow-lg ring-1 ring-line"
    >
      <FracBar n={a} d={b} width={240} />
      <span className="text-3xl font-black text-primary-700">
        {a}/{b}
      </span>
    </motion.button>
  );
  return (
    <div className="flex flex-col items-center gap-4">
      <Stage tilt={18} height="min-h-[16rem] py-4">
        <div className="flex flex-wrap items-center justify-center gap-6">
          {card('first', round.n, round.d)}
          <span className="text-2xl font-black text-ink-subtle" aria-hidden="true">
            or
          </span>
          {card('second', m, e)}
        </div>
      </Stage>
      <button type="button" onClick={() => pick('same')} className="min-h-[44px] rounded-xl border-2 border-line-strong bg-surface px-6 font-semibold text-ink active:scale-95">
        Same
      </button>
    </div>
  );
}

function Twins({ round, say, onWin }: { round: Round; say: Say; onWin: (tries: number) => void }) {
  const lines = useLines<ReturnType<typeof twinsLines>>('twins', round);
  const [tries, setTries] = useState(0);
  const [wrong, setWrong] = useState<number[]>([]);
  const pick = (i: number) => {
    if (i === twinOf(round)) return onWin(tries);
    setTries((t) => t + 1);
    setWrong((w) => [...w, i]);
    say(lines.hint);
  };
  return (
    <div className="flex flex-col items-center gap-4">
      <Stage tilt={16} height="min-h-[26rem] py-4">
        <div className="flex flex-col items-center gap-5">
          <div className="flex items-center gap-4 rounded-2xl bg-accent-soft p-3 ring-2 ring-accent-bright">
            <FracBar n={round.n} d={round.d} />
            <span className="text-3xl font-black text-primary-700">
              {round.n}/{round.d}
            </span>
          </div>
          <div className="flex flex-col gap-2">
            {(round.choices ?? []).map(([a, b], i) => (
              <motion.button
                key={i}
                type="button"
                onClick={() => pick(i)}
                disabled={wrong.includes(i)}
                animate={wrong.includes(i) ? { x: [0, -8, 8, -4, 0], opacity: 0.4 } : { x: 0, opacity: 1 }}
                whileTap={{ scale: 0.97 }}
                aria-label={`${a} over ${b}`}
                className="flex items-center gap-4 rounded-xl bg-surface p-2 pr-4 shadow ring-1 ring-line"
              >
                <FracBar n={a} d={b} />
                <span className="text-2xl font-black text-ink">
                  {a}/{b}
                </span>
              </motion.button>
            ))}
          </div>
        </div>
      </Stage>
    </div>
  );
}

function HalfOrNot({ round, say, onWin }: { round: Round; say: Say; onWin: (tries: number) => void }) {
  const lines = useLines<ReturnType<typeof halfLines>>('half', round);
  const one = round.ref === 'one';
  const [tries, setTries] = useState(0);
  const W = 300;
  const pick = (a: 'less' | 'equal' | 'more') => {
    if (a === halfAnswer(round)) return onWin(tries);
    setTries((t) => t + 1);
    say(lines.hint);
  };
  return (
    <div className="flex flex-col items-center gap-4">
      <Stage tilt={18} height="min-h-[15rem] py-4">
        <div className="relative pt-7">
          <FracBar n={round.n} d={round.d} width={W} />
          {/* The line to compare with: the middle of the bar, or its end for one whole. */}
          <div className="absolute top-0 h-[calc(100%+6px)] border-l-4 border-dashed border-primary-600" style={{ left: one ? W : W / 2 }} aria-hidden="true" />
          <span className="absolute top-0 -translate-x-1/2 rounded bg-primary-600 px-2 text-xs font-bold text-white" style={{ left: one ? W : W / 2 }}>
            {one ? '1 whole' : 'half'}
          </span>
          <p className="mt-3 text-center text-3xl font-black text-primary-700">
            {round.n}/{round.d}
          </p>
        </div>
      </Stage>
      <div className="flex flex-wrap justify-center gap-2" role="group" aria-label={one ? 'Compared with one whole' : 'Compared with a half'}>
        {(['less', 'equal', 'more'] as const).map((a) => (
          <button key={a} type="button" onClick={() => pick(a)} className="min-h-[44px] rounded-xl border-2 border-line-strong bg-surface px-4 font-semibold text-ink hover:border-primary-600 active:scale-95">
            {a === 'less' ? 'Less than' : a === 'equal' ? 'Exactly' : 'More than'} {one ? '1' : 'half'}
          </button>
        ))}
      </div>
    </div>
  );
}

function MakeWhole({ round, say, onWin }: { round: Round; say: Say; onWin: (tries: number) => void }) {
  const lines = useLines<ReturnType<typeof wholeLines>>('whole', round);
  const [tries, setTries] = useState(0);
  const [done, setDone] = useState(false);
  const pick = (k: number) => {
    if (k === wholeMissing(round)) {
      setDone(true); // the missing pieces fill in
      return setTimeout(() => onWin(tries), 900);
    }
    setTries((t) => t + 1);
    say(lines.hint);
  };
  return (
    <div className="flex flex-col items-center gap-4">
      <Stage tilt={18} height="min-h-[13rem] py-4">
        <div className="flex flex-col items-center gap-3">
          <FracBar n={done ? round.d : round.n} d={round.d} width={320} />
          <p className="text-3xl font-black text-primary-700">
            {round.n}/{round.d} + ? = 1
          </p>
        </div>
      </Stage>
      <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="How many more pieces?">
        {Array.from({ length: round.d }, (_, i) => i + 1).map((k) => (
          <button key={k} type="button" onClick={() => pick(k)} className="min-h-[44px] min-w-[48px] rounded-xl border-2 border-line-strong bg-surface px-3 text-lg font-semibold text-ink hover:border-primary-600 active:scale-95">
            {k}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---- The games ----

const SCENES: Record<GameId, typeof Pizza> = { pizza: Pizza, share: Chocolate, jump: Jump, compare: Compare, twins: Twins, half: HalfOrNot, whole: MakeWhole };
const ask = (g: Game, r: Round, lang: Lang) => (g.id === 'pizza' ? roundLinesIn('pizza', r, lang).cut! : roundLinesIn(g.id, r, lang).ask!);
const right = (g: Game, r: Round, lang: Lang) => roundLinesIn(g.id, r, lang).right!;

/** `quiet`: a doubt is being asked or answered; Almo stops talking so the teacher is heard alone. */
/**
 * `only`: a game break in a class: that game straight away, `maxRounds` rounds, and at the end
 * "Back to the class" (`onDone`) instead of the game list.
 */
export function FractionGames({
  sound,
  onRound,
  studentName,
  quiet = false,
  only,
  maxRounds,
  onDone,
  rounds,
  opening: breakOpening,
  lang = 'en',
}: {
  sound: boolean;
  onRound?: (r: RoundResult) => void;
  studentName: string;
  quiet?: boolean;
  only?: GameId;
  maxRounds?: number;
  onDone?: () => void;
  /** A break's own rounds (a teacher's example) and what Almo opens it with. */
  rounds?: Round[];
  opening?: string;
  /** The class's language: Almo's lines, the games' names and intros. */
  lang?: Lang;
}) {
  const { line, shown, talking, say, hush, clear } = useAlmo(sound);
  // After the doubt, a line it cut off mid-word is said again, so Almo isn't left half-way through it.
  useEffect(() => {
    if (quiet) hush();
    else if (line && shown < 1) void say(line);
  }, [quiet]); // eslint-disable-line react-hooks/exhaustive-deps
  const [game, setGame] = useState<Game | null>(null);
  const [round, setRound] = useState(0);
  const [won, setWon] = useState(false);
  const [stars, setStars] = useState(0);
  const [burst, setBurst] = useState(0);
  const [mood, setMood] = useState<AlmoMood>('hello');

  // Which play this is: a cheer still finishing after the child left or restarted doesn't carry on.
  const play = useRef(0);
  // `opening`: what Almo says first (a game break's line tying it to the lesson), else the game's intro.
  const start = (full: Game, opening?: string) => {
    const g = maxRounds ? { ...full, rounds: full.rounds.slice(0, maxRounds) } : full;
    play.current++;
    setGame(g);
    setRound(0);
    setWon(false);
    setStars(0);
    setMood('hello');
    say(opening ?? gameText(g.id, lang).intro).then((done) => done && say(ask(g, g.rounds[0]!, lang)));
  };

  // A game break starts at once (the class's join tap already unlocked the sound).
  useEffect(() => {
    const g = only && GAMES.find((x) => x.id === only);
    if (g) start(rounds ? { ...g, rounds } : g, breakOpening ?? breakIntro(g.id, lang));
    return () => hush();
  }, [only]); // eslint-disable-line react-hooks/exhaustive-deps

  const win = (tries: number) => {
    const g = game!;
    const r = g.rounds[round]!;
    const mine = play.current;
    onRound?.({ game: g.id, round, tries });
    setStars((s) => s + (tries === 0 ? 3 : tries === 1 ? 2 : 1));
    setBurst((b) => b + 1);
    setMood('yay');
    // The next round once Almo has finished cheering (and the child has seen the right answer).
    Promise.all([say(right(g, r, lang)), new Promise((ok) => setTimeout(ok, 1800))]).then(() => {
      if (mine !== play.current) return;
      setMood('hello');
      if (round + 1 < g.rounds.length) {
        setRound(round + 1);
        say(ask(g, g.rounds[round + 1]!, lang));
      } else {
        setWon(true);
        say(gameDone(lang));
      }
    });
  };

  const Scene = game ? SCENES[game.id] : null;
  const wrapSay: Say = (text) => {
    setMood('keep-going');
    return say(text);
  };

  return (
    <LangCtx.Provider value={lang}>
    <div className="relative overflow-hidden rounded-2xl border border-line bg-gradient-to-b from-primary-50 to-surface">
      <div className="flex items-start gap-3 p-4">
        <Almo mood={mood} talking={talking} className="h-20 w-20 flex-none" />
        <p className="sr-only" aria-live="polite">
          {line}
        </p>
        <div className="min-h-[3.5rem] flex-1 rounded-2xl rounded-tl-sm bg-surface px-4 py-3 text-ink shadow-sm ring-1 ring-line" aria-hidden={line ? true : undefined}>
          {line ? (
            <>
              {line.slice(0, Math.ceil(shown * line.length))}
              {/* The rest of the line holds its place, so the bubble doesn't grow as the words come. */}
              <span className="invisible">{line.slice(Math.ceil(shown * line.length))}</span>
            </>
          ) : (
            lang === 'hi' ? `नमस्ते ${studentName}! कोई खेल चुनो और भिन्न से खेलें।` : lang === 'hinglish' ? `Hi ${studentName}! Koi game chuno aur fractions ke saath khelo.` : `Hi ${studentName}! Pick a game and let us play with fractions.`
          )}
        </div>
        {game && (
          <div className="flex-none text-right">
            <p className="text-xs text-ink-subtle">{won ? 'Done' : `Round ${round + 1} of ${game.rounds.length}`}</p>
            <p className="text-lg font-bold text-accent" aria-label={`${stars} stars`}>
              ★ {stars}
            </p>
          </div>
        )}
      </div>

      <div className="relative px-4 pb-5">
        <Confetti burst={burst} />
        <AnimatePresence mode="wait">
          {!game ? (
            <motion.div key="pick" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {GAMES.map((g, i) => (
                <motion.button
                  key={g.id}
                  type="button"
                  onClick={() => start(g)}
                  whileHover={{ y: -4, rotateX: 6 }}
                  whileTap={{ scale: 0.97 }}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0, transition: { delay: i * 0.08 } }}
                  className="flex flex-col items-start gap-1 rounded-xl border border-line bg-surface p-4 text-left shadow-sm"
                  style={{ transformPerspective: 600 }}
                >
                  <GameIcon id={g.id} />
                  <span className="font-semibold text-ink">{gameText(g.id, lang).title}</span>
                  <span className="text-sm text-ink-muted">{gameText(g.id, lang).teaches}</span>
                </motion.button>
              ))}
            </motion.div>
          ) : won ? (
            <motion.div key="won" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex flex-col items-center gap-3 py-8 text-center">
              <svg viewBox="0 0 24 24" className="h-14 w-14 text-accent-bright" aria-hidden="true">
                <path fill="currentColor" d="m12 2 3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.8 5.7 21.4l1.5-7.1L1.8 9.4 9 8.6z" />
              </svg>
              <p className="text-xl font-bold text-ink">
                {gameText(game.id, lang).title}: {stars} ★
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {onDone && (
                  <button
                    type="button"
                    onClick={() => {
                      clear();
                      onDone();
                    }}
                    className="min-h-[44px] rounded-xl bg-primary-600 px-5 font-semibold text-white"
                  >
                    Back to the class
                  </button>
                )}
                <button type="button" onClick={() => start(game)} className="min-h-[44px] rounded-xl border-2 border-line-strong bg-surface px-5 font-semibold text-ink">
                  Play again
                </button>
                {!onDone && (
                  <button
                    type="button"
                    onClick={() => {
                      clear();
                      play.current++;
                      setGame(null);
                    }}
                    className="min-h-[44px] rounded-xl bg-primary-600 px-5 font-semibold text-white"
                  >
                    Another game
                  </button>
                )}
              </div>
            </motion.div>
          ) : (
            Scene && (
              <motion.div key={`${game.id}-${round}`} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }}>
                <Scene round={game.rounds[round]!} say={wrapSay} onWin={win} />
              </motion.div>
            )
          )}
        </AnimatePresence>
        {game && !won && !onDone && (
          <button type="button" onClick={() => {
                    clear();
                    play.current++;
                    setGame(null);
                  }} className="mt-3 text-sm font-medium text-ink-muted underline-offset-2 hover:underline">
            ← All games
          </button>
        )}
      </div>
    </div>
    </LangCtx.Provider>
  );
}
