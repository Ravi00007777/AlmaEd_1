'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Button } from '@/components/ui/button';
import { cn } from '@/components/ui/cn';
import { Almo, type AlmoMood } from '@/components/landing/almo';
import { Confetti, useAlmo } from '@/components/landing/fraction-games';
import { preloadClips, unlockAudio } from '@/components/landing/device-voice';
import { CLASS_VOICE, voiceFile } from '@/components/landing/lessons';
import { EP1, FOODS, ROOMS, area, bigDayLines, cutPieces, dadiLine, isFair, shares, type Food, type Pt } from '@/lib/big-day';
import { STORY_VIDEOS } from '@/lib/story-videos';

// Almo's Big Day at Home: the house and Dadi's train (the map), and room 1, Tiffin Trouble: the hook video,
// Fair Share Cutter, Almo's mistake, the big job, the secret code and Dadi's voice note. Game words only:
// no marks, no red crosses; a cut that isn't fair wobbles and the child tries again at once.

const KEY = 'big-day-done';
// ponytail: finished rooms live in this browser only; move them to the database (like the games' rounds) once rooms 2-9 exist.
function useDone() {
  const [done, setDone] = useState<number[]>([]);
  useEffect(() => {
    try {
      setDone(JSON.parse(localStorage.getItem(KEY) ?? '[]'));
    } catch {}
  }, []);
  const finish = (i: number) =>
    setDone((d) => {
      const next = [...new Set([...d, i])];
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  return [done, finish] as const;
}

export function BigDay({ name }: { name: string }) {
  const [done, finish] = useDone();
  const [playing, setPlaying] = useState(false);
  if (playing) return <TiffinTrouble onFinish={() => finish(0)} onLeave={() => setPlaying(false)} />;
  return (
    <div className="flex flex-col gap-5">
      <TrainTracker stops={done.length} />
      <House name={name} done={done} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ROOMS.map((r, i) => (
          <StickyNote key={r.title} n={i + 1} title={r.title} where={`${r.room} · ${r.time}`} note={r.note} done={done.includes(i)} tilt={i % 2 ? 1.2 : -1.2}>
            {i === 0 ? (
              <Button
                size="sm"
                onClick={() => {
                  unlockAudio(); // inside the tap, so Almo can speak
                  setPlaying(true);
                }}
              >
                {done.includes(0) ? 'Play again' : 'Peel the note'}
              </Button>
            ) : (
              <span className="text-xs font-semibold text-ink-subtle">Opens soon</span>
            )}
          </StickyNote>
        ))}
      </div>
    </div>
  );
}

// ---- The map ----

function StickyNote({ n, title, where, note, done, tilt, children }: { n: number; title: string; where: string; note: string; done: boolean; tilt: number; children: React.ReactNode }) {
  return (
    <div className={cn('relative flex flex-col gap-2 rounded-sm bg-[#FFF4B8] p-4 pt-6 shadow-[0_10px_18px_-10px_rgba(38,35,92,0.45)]', n > 1 && 'opacity-80')} style={{ rotate: `${tilt}deg` }}>
      <span className="absolute -top-2 left-1/2 h-5 w-16 -translate-x-1/2 rotate-[-3deg] bg-white/60 shadow-sm" aria-hidden="true" />
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#8A6A12]">Room {n}</p>
        {done && <span className="rounded-full bg-success px-2 py-0.5 text-[11px] font-semibold text-white">Ready</span>}
      </div>
      <p className="font-[Caveat,cursive] text-2xl font-bold leading-tight text-ink">{title}</p>
      <p className="text-xs font-medium text-ink-muted">{where}</p>
      <p className="text-sm text-ink">&ldquo;{note}&rdquo;</p>
      <div className="mt-auto pt-1">{children}</div>
    </div>
  );
}

function TrainTracker({ stops }: { stops: number }) {
  const total = ROOMS.length;
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-center justify-between text-sm">
        <p className="font-semibold text-ink">Dadi&apos;s train</p>
        <p className="text-ink-muted">{stops >= total ? 'Dadi is home!' : `${total - stops} ${total - stops === 1 ? 'stop' : 'stops'} to home · arrives 7 pm`}</p>
      </div>
      <div className="relative mx-4 mt-5 h-12">
        <div className="absolute inset-x-0 top-8 h-2 rounded-full bg-[repeating-linear-gradient(90deg,#B9A38C_0_4px,transparent_4px_10px)]" aria-hidden="true" />
        <div className="absolute inset-x-0 top-8 h-0.5 bg-[#8C7A68]" aria-hidden="true" />
        {Array.from({ length: total + 1 }, (_, i) => (
          <span
            key={i}
            className={cn('absolute top-[26px] h-4 w-4 -translate-x-1/2 rounded-full border-2', i <= stops ? 'border-primary-600 bg-primary-600' : 'border-line-strong bg-surface', i === total && 'h-5 w-5 top-6 border-accent bg-accent-bright')}
            style={{ left: `${(i / total) * 100}%` }}
            aria-hidden="true"
          />
        ))}
        <motion.div className="absolute top-0 -translate-x-1/2" initial={false} animate={{ left: `${(Math.min(stops, total) / total) * 100}%` }} transition={{ type: 'spring', stiffness: 60, damping: 14 }} aria-hidden="true">
          <TrainIcon />
        </motion.div>
        <span className="sr-only">{`Dadi's train has passed ${stops} of ${total} stops.`}</span>
      </div>
    </div>
  );
}

function TrainIcon() {
  return (
    <svg width="58" height="30" viewBox="0 0 58 30">
      <rect x="2" y="8" width="24" height="14" rx="3" fill="#F6C667" stroke="#26235C" strokeWidth="2" />
      <rect x="6" y="11" width="6" height="5" rx="1" fill="#fff" />
      <rect x="15" y="11" width="6" height="5" rx="1" fill="#fff" />
      <rect x="28" y="6" width="26" height="16" rx="4" fill="#9E2259" stroke="#26235C" strokeWidth="2" />
      <rect x="44" y="2" width="6" height="6" rx="1" fill="#26235C" />
      <rect x="32" y="10" width="8" height="6" rx="1" fill="#fff" />
      {[8, 20, 34, 48].map((x) => (
        <circle key={x} cx={x} cy="25" r="3.5" fill="#26235C" />
      ))}
    </svg>
  );
}

// The cutaway house: a room lights up once all its jobs are done; the child's name is on the door.
const HOUSE: { name: string; rooms: number[]; x: number; y: number; w: number; h: number }[] = [
  { name: 'Terrace', rooms: [2], x: 70, y: 40, w: 230, h: 70 },
  { name: 'Spare bedroom', rooms: [1], x: 70, y: 110, w: 230, h: 110 },
  { name: 'Balcony', rooms: [7], x: 300, y: 110, w: 230, h: 110 },
  { name: 'Kitchen', rooms: [0, 3, 6], x: 70, y: 220, w: 170, h: 120 },
  { name: 'Dining', rooms: [4], x: 240, y: 220, w: 130, h: 120 },
  { name: 'Living room', rooms: [5], x: 370, y: 220, w: 160, h: 120 },
];

function House({ name, done }: { name: string; done: number[] }) {
  const reduce = useReducedMotion();
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-gradient-to-b from-[#DCEBFA] to-[#F7F1E8]">
      <svg viewBox="0 0 600 380" className="block h-auto w-full" role="img" aria-label={`The house: ${HOUSE.filter((r) => r.rooms.every((i) => done.includes(i))).length} of ${HOUSE.length} rooms ready.`}>
        <circle cx="540" cy="52" r="26" fill="#FFD66B" opacity="0.9" />
        <rect x="0" y="340" width="600" height="40" fill="#C9E3B0" />
        {/* the roof line and the terrace's clothesline */}
        <path d="M60 40 H310 L310 110 H540 L540 340 H60 Z" fill="#fff" stroke="#26235C" strokeWidth="3" strokeLinejoin="round" />
        <path d="M300 110 L320 82 H550 L540 110" fill="#9E2259" stroke="#26235C" strokeWidth="3" strokeLinejoin="round" />
        {HOUSE.map((r) => {
          const lit = r.rooms.every((i) => done.includes(i));
          return (
            <g key={r.name}>
              <motion.rect
                x={r.x + 4}
                y={r.y + 4}
                width={r.w - 8}
                height={r.h - 8}
                rx="6"
                initial={false}
                animate={{ fill: lit ? '#FFE79A' : '#E9E6F2' }}
                transition={{ duration: reduce ? 0 : 0.8 }}
              />
              {lit && !reduce && <motion.rect x={r.x + 4} y={r.y + 4} width={r.w - 8} height={r.h - 8} rx="6" fill="#FFF6C9" initial={{ opacity: 0.9 }} animate={{ opacity: 0 }} transition={{ duration: 1.4 }} />}
              <text x={r.x + 14} y={r.y + 26} className="fill-ink text-[15px] font-semibold">
                {r.name}
              </text>
              {r.rooms.map((i, k) => (
                <g key={i} transform={`translate(${r.x + 14 + k * 34} ${r.y + r.h - 44}) rotate(${k % 2 ? 4 : -4})`}>
                  <rect width="28" height="28" rx="2" fill={done.includes(i) ? '#2F8F5B' : '#FFF4B8'} stroke="#C9A93A" />
                  <text x="14" y="19" textAnchor="middle" className={cn('text-[13px] font-bold', done.includes(i) ? 'fill-white' : 'fill-ink')}>
                    {i + 1}
                  </text>
                </g>
              ))}
            </g>
          );
        })}
        <path d="M110 70 H270" stroke="#8C7A68" strokeWidth="1.5" strokeDasharray="2 3" />
        <line x1="300" y1="110" x2="300" y2="340" stroke="#26235C" strokeWidth="3" />
        <line x1="60" y1="220" x2="540" y2="220" stroke="#26235C" strokeWidth="3" />
        {/* the front door, with the Home Helper's name: Dadi rings this bell in room 9 */}
        <g transform="translate(262 268)">
          <rect width="76" height="72" rx="4" fill={done.includes(8) ? '#FFE79A' : '#9E2259'} stroke="#26235C" strokeWidth="3" />
          <rect x="10" y="12" width="56" height="18" rx="3" fill="#fff" stroke="#26235C" strokeWidth="1.5" />
          <text x="38" y="25" textAnchor="middle" className="fill-ink text-[11px] font-bold">
            {name.slice(0, 10)}
          </text>
          <circle cx="62" cy="46" r="3.5" fill="#F6C667" />
        </g>
      </svg>
    </div>
  );
}

// ---- Room 1: Tiffin Trouble ----

type Beat = 'hook' | 'ask' | 'play' | 'mistake' | 'boss' | 'code' | 'dadi';
const BEATS: { id: Beat; label: string }[] = [
  { id: 'hook', label: 'The note' },
  { id: 'ask', label: 'Fair?' },
  { id: 'play', label: 'Fair Share Cutter' },
  { id: 'mistake', label: "Almo's turn" },
  { id: 'boss', label: 'The big job' },
  { id: 'code', label: 'Secret code' },
  { id: 'dadi', label: 'Dadi' },
];
const HOOK = STORY_VIDEOS.find((v) => v.id === 'big-day-1')!;

function TiffinTrouble({ onFinish, onLeave }: { onFinish: () => void; onLeave: () => void }) {
  const [sound, setSound] = useState(true);
  const almo = useAlmo(sound);
  const [beat, setBeat] = useState<Beat>('hook');
  const [mood, setMood] = useState<AlmoMood>('hello');
  const [round, setRound] = useState(0);
  const [tries, setTries] = useState(0);
  const [burst, setBurst] = useState(0);
  const [busy, setBusy] = useState(false);
  const [overlap, setOverlap] = useState(false); // the torn pieces laid on top of each other
  const [quarter, setQuarter] = useState(false);
  useEffect(() => preloadClips(bigDayLines().map((text) => voiceFile({ who: 'mentor', text }, CLASS_VOICE))), []);

  // Almo says lines one after another; false if the child moved on meanwhile.
  const says = async (...lines: string[]) => {
    setBusy(true);
    for (const l of lines) if (!(await almo.say(l))) return false;
    setBusy(false);
    return true;
  };
  const go = (b: Beat) => {
    setBeat(b);
    setTries(0);
    if (b === 'ask') {
      setMood('hmm');
      void says(EP1.ask);
    } else if (b === 'play') {
      setMood('hello');
      setRound(0);
      void says(EP1.rounds[0]!.ask);
    } else if (b === 'mistake') {
      setMood('hello');
      void says(EP1.mistake);
    } else if (b === 'boss') {
      setMood('keep-going');
      void says(EP1.boss);
    } else if (b === 'code') {
      setMood('yay');
      setQuarter(false);
      void says(EP1.reveal).then((ok) => ok && (setQuarter(true), says(EP1.revealQuarter)));
    } else if (b === 'dadi') {
      setMood('hello');
      onFinish();
      void says(EP1.dadiIntro, dadiLine(0), EP1.next);
    }
  };
  const win = () => {
    setBurst((n) => n + 1);
    setMood('yay');
  };

  const answerAsk = async (bigger: boolean) => {
    if (busy) return;
    if (bigger) {
      win();
      if (await says(EP1.sharpEyes, EP1.needCut)) go('play');
    } else {
      setOverlap(true);
      setMood('hmm');
      if (await says(EP1.check, EP1.checked, EP1.needCut)) go('play');
    }
  };
  const cutDone = async (fair: boolean) => {
    if (fair) {
      win();
      if (!(await says(EP1.fair[round]!))) return;
      if (round + 1 < EP1.rounds.length) {
        setRound(round + 1);
        setTries(0);
        setMood('hello');
        void says(EP1.rounds[round + 1]!.ask);
      } else go('mistake');
    } else {
      setMood('hmm');
      setTries((t) => t + 1);
      void says(EP1.wobble[Math.min(tries, EP1.wobble.length - 1)]!);
    }
  };
  const answerMistake = async (caught: boolean) => {
    if (busy) return;
    if (caught) {
      win();
      if (await says(EP1.mistakeCaught)) go('boss');
    } else {
      setMood('hmm');
      void says(EP1.mistakeMissed);
    }
  };
  const bossDone = async (fair: boolean) => {
    if (fair) {
      win();
      if (await says(EP1.bossFair)) go('code');
    } else {
      setMood('hmm');
      void says(EP1.bossWobble);
    }
  };

  const at = BEATS.findIndex((b) => b.id === beat);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-accent">Room 1 · Kitchen · 8 am</p>
          <p className="text-xl font-bold text-ink">Tiffin Trouble</p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => setSound((s) => !s)} aria-pressed={sound}>
            {sound ? 'Sound on' : 'Sound off'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              almo.hush();
              onLeave();
            }}
          >
            Back to the house
          </Button>
        </div>
      </div>
      <ol className="flex gap-1.5 overflow-x-auto pb-1" aria-label="Room 1 jobs">
        {BEATS.map((b, i) => (
          <li
            key={b.id}
            aria-current={i === at ? 'step' : undefined}
            className={cn('shrink-0 rounded-full px-3 py-1 text-xs font-semibold', i < at ? 'bg-success-soft text-success' : i === at ? 'bg-primary-600 text-white' : 'bg-surface-muted text-ink-subtle')}
          >
            {b.label}
          </li>
        ))}
      </ol>

      {beat === 'hook' ? (
        <div className="overflow-hidden rounded-2xl border border-line bg-ink">
          <video src={`/videos/${HOOK.id}.mp4`} className="aspect-video w-full" controls autoPlay playsInline muted={!sound} onEnded={() => go('ask')} onError={() => go('ask')}>
            {HOOK.lines.join(' ')}
          </video>
          <div className="flex items-center justify-between gap-3 bg-surface px-4 py-3">
            <p className="text-sm text-ink-muted">Mummy left a sticky note on the fridge…</p>
            <Button size="sm" variant="ghost" onClick={() => go('ask')}>
              Skip
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
          <div className="relative overflow-hidden rounded-2xl border border-line bg-[linear-gradient(180deg,#FFF8EC_0%,#FBEBD3_100%)] p-4 sm:p-6">
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-[repeating-linear-gradient(90deg,#E8D2B0_0_60px,#E2C9A3_60px_120px)] opacity-60" aria-hidden="true" />
            <Confetti burst={burst} />
            <div className="relative">
              {beat === 'ask' && (
                <div className="flex flex-col items-center gap-4">
                  <Chhotu says="Hey! Mine is the tiny one!" />
                  <Plate>
                    <FoodPieces food={FOODS.paratha} cuts={TORN} gap={10} stack={overlap} />
                  </Plate>
                  <div className="flex flex-wrap justify-center gap-3">
                    <Button size="lg" variant="outline" disabled={busy || overlap} onClick={() => answerAsk(false)}>
                      They look fair
                    </Button>
                    <Button size="lg" disabled={busy || overlap} onClick={() => answerAsk(true)}>
                      One piece is bigger
                    </Button>
                  </div>
                </div>
              )}
              {beat === 'play' && (
                <div className="flex flex-col items-center gap-3">
                  <p className="text-sm font-semibold text-ink-muted">
                    Fair Share Cutter · {round + 1} of {EP1.rounds.length}: the {FOODS[EP1.rounds[round]!.food].name}
                  </p>
                  <Cutter key={round} food={FOODS[EP1.rounds[round]!.food]} parts={2} hint={tries > 1} onResult={cutDone} />
                </div>
              )}
              {beat === 'mistake' && (
                <div className="flex flex-col items-center gap-4">
                  <p className="text-sm font-semibold text-ink-muted">Almo cut the roti. Two halves?</p>
                  <Plate>
                    <FoodPieces food={FOODS.roti} cuts={[[[0, 64], [200, 64]]]} gap={10} />
                  </Plate>
                  <div className="flex flex-wrap justify-center gap-3">
                    <Button size="lg" variant="outline" disabled={busy} onClick={() => answerMistake(false)}>
                      Yes, two halves
                    </Button>
                    <Button size="lg" disabled={busy} onClick={() => answerMistake(true)}>
                      No, not fair
                    </Button>
                  </div>
                </div>
              )}
              {beat === 'boss' && (
                <div className="flex flex-col items-center gap-3">
                  <p className="text-sm font-semibold text-ink-muted">The big job: four fair pieces, two cuts</p>
                  <div className="flex gap-3 text-xs font-semibold text-ink">
                    {['Mummy', 'Papa', 'Chhotu', 'Almo'].map((p) => (
                      <span key={p} className="rounded-full bg-white/80 px-3 py-1 shadow-sm">
                        {p}
                      </span>
                    ))}
                  </div>
                  <Cutter food={FOODS.paratha} parts={4} cuts={2} onResult={bossDone} />
                </div>
              )}
              {beat === 'code' && (
                <div className="flex flex-col items-center gap-4 py-2">
                  <p className="text-sm font-semibold text-ink-muted">Almo&apos;s secret code, on the steel tiffin lid</p>
                  <div className="flex flex-wrap items-center justify-center gap-6">
                    <TiffinLid n={1} d={2} />
                    <AnimatePresence>{quarter && <TiffinLid key="q" n={1} d={4} />}</AnimatePresence>
                  </div>
                  <p className="max-w-md text-center text-sm text-ink-muted">The bottom number: how many fair pieces in all. The top number: how many we take.</p>
                  <Button disabled={busy} onClick={() => go('dadi')}>
                    The kitchen is ready
                  </Button>
                </div>
              )}
              {beat === 'dadi' && (
                <div className="flex flex-col items-center gap-5 py-4">
                  <VoiceNote text={ROOMS[0]!.dadi} onPlay={() => void says(dadiLine(0))} />
                  <p className="text-center text-sm text-ink-muted">The kitchen lights up, and Dadi&apos;s train moves one stop closer.</p>
                  <Button
                    onClick={() => {
                      almo.hush();
                      onLeave();
                    }}
                  >
                    Back to the house
                  </Button>
                </div>
              )}
            </div>
          </div>
          <AlmoSays line={almo.line} shown={almo.shown} talking={almo.talking} mood={mood} />
        </div>
      )}
    </div>
  );
}

// Almo tore the paratha: a big piece and a tiny one.
const TORN: [Pt, Pt][] = [[[0, 58], [200, 44]]];

function AlmoSays({ line, shown, talking, mood }: { line: string; shown: number; talking: boolean; mood: AlmoMood }) {
  return (
    <div className="flex flex-row items-end gap-3 lg:flex-col lg:items-center">
      <div className="relative min-h-[96px] flex-1 rounded-2xl border border-line bg-surface p-4 text-ink shadow-sm lg:w-full" aria-live="polite">
        <p className="text-base font-medium leading-snug">{line ? line.slice(0, Math.ceil(line.length * shown)) : '…'}</p>
        <span className="sr-only">{line}</span>
        <span className="absolute -bottom-2 right-10 h-4 w-4 rotate-45 border-b border-r border-line bg-surface lg:left-1/2 lg:right-auto lg:-translate-x-1/2" aria-hidden="true" />
      </div>
      <Almo view="full" mood={mood} talking={talking} className="h-36 w-auto shrink-0 lg:h-56" />
    </div>
  );
}

function Chhotu({ says }: { says: string }) {
  return (
    <div className="flex items-center gap-3">
      <svg width="52" height="52" viewBox="0 0 52 52" aria-hidden="true">
        <circle cx="26" cy="28" r="20" fill="#C98A5E" stroke="#26235C" strokeWidth="2" />
        <path d="M8 22 Q12 6 26 7 Q42 6 44 22 Q36 14 26 15 Q14 14 8 22 Z" fill="#26235C" />
        <circle cx="19" cy="28" r="2.6" fill="#26235C" />
        <circle cx="33" cy="28" r="2.6" fill="#26235C" />
        <path d="M18 38 Q26 33 34 38" fill="none" stroke="#26235C" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      <p className="rounded-2xl rounded-bl-sm bg-white px-4 py-2 font-semibold text-ink shadow-sm">
        <span className="mr-1 text-xs font-semibold uppercase tracking-[0.08em] text-primary-700">Chhotu</span> {says}
      </p>
    </div>
  );
}

function Plate({ children }: { children: React.ReactNode }) {
  return (
    <svg viewBox="-20 -20 240 240" className="h-56 w-56 sm:h-64 sm:w-64" aria-hidden="true">
      <circle cx="100" cy="104" r="114" fill="#26235C" opacity="0.08" />
      <circle cx="100" cy="100" r="114" fill="#F3F5F8" stroke="#C5CCD6" strokeWidth="3" />
      <circle cx="100" cy="100" r="100" fill="#fff" stroke="#E2E6EC" strokeWidth="2" />
      {children}
    </svg>
  );
}

// ---- Fair Share Cutter ----

const centre = (p: Pt[]): Pt => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];

const LOOK: Record<Food['id'], { base: [string, string]; edge: string; spot: string }> = {
  paratha: { base: ['#F7CF7A', '#D99A45'], edge: '#A8692A', spot: '#9A5A22' },
  roti: { base: ['#F3DDA6', '#DDB775'], edge: '#B08144', spot: '#7E5326' },
  sandwich: { base: ['#F6E2B4', '#E9C98A'], edge: '#B9773A', spot: '#6BA44A' },
  samosa: { base: ['#EDB55C', '#C9822F'], edge: '#8F5A1F', spot: '#B7742B' },
};
// Spots that make it look cooked (paratha, roti), seeds on the bread, ridges on the samosa.
const SPOTS: Pt[] = [[62, 70], [128, 58], [90, 112], [140, 120], [70, 140], [112, 150], [150, 88], [45, 104], [104, 80]];

/** A food fallen into pieces along straight cuts, the pieces drawn `gap` apart (or `stack`ed, the small on the big). */
function FoodPieces({ food, cuts, gap, stack, glow }: { food: Food; cuts: [Pt, Pt][]; gap: number; stack?: boolean; glow?: boolean }) {
  const id = useId().replace(/:/g, '');
  const look = LOOK[food.id];
  const parts = cutPieces(food.poly, cuts);
  const whole = centre(food.poly);
  const big = parts.reduce((a, b) => (area(b) > area(a) ? b : a));
  return (
    <g>
      <defs>
        <radialGradient id={`${id}g`} cx="45%" cy="40%" r="70%">
          <stop offset="0%" stopColor={look.base[0]} />
          <stop offset="100%" stopColor={look.base[1]} />
        </radialGradient>
        <pattern id={`${id}p`} patternUnits="userSpaceOnUse" width="200" height="200">
          <rect width="200" height="200" fill={`url(#${id}g)`} />
          {SPOTS.map(([x, y], i) => (food.id === 'samosa' ? <path key={i} d={`M${x - 8} ${y} q8 -6 16 0`} stroke={look.spot} strokeWidth="2" fill="none" opacity="0.5" /> : <circle key={i} cx={x} cy={y} r={food.id === 'sandwich' ? 1.6 : 5 + (i % 3) * 2} fill={look.spot} opacity={food.id === 'sandwich' ? 0.7 : 0.28} />))}
        </pattern>
      </defs>
      {parts.map((p, i) => {
        const [cx, cy] = centre(p);
        const len = Math.hypot(cx - whole[0], cy - whole[1]) || 1;
        // Stacked: every piece slides onto the biggest one's place, so the tiny one plainly doesn't cover it.
        const [bx, by] = centre(big);
        const dx = stack ? bx - cx : ((cx - whole[0]) / len) * gap;
        const dy = stack ? by - cy : ((cy - whole[1]) / len) * gap;
        return (
          <motion.polygon
            key={`${i}-${p.length}`}
            points={p.map((q) => q.join(',')).join(' ')}
            fill={`url(#${id}p)`}
            stroke={look.edge}
            strokeWidth={food.id === 'sandwich' ? 6 : 3}
            strokeLinejoin="round"
            initial={false}
            animate={{ x: dx, y: dy, opacity: stack && p !== big ? 0.85 : 1 }}
            transition={{ type: 'spring', stiffness: 160, damping: 16 }}
            style={glow ? { filter: 'drop-shadow(0 0 6px rgba(47,143,91,0.9))' } : undefined}
          />
        );
      })}
    </g>
  );
}

/** Drag a knife across the food; once all the cuts are made, the pieces are fair (glow) or not (wobble, then try again). */
function Cutter({ food, parts, cuts = 1, hint, onResult }: { food: Food; parts: number; cuts?: number; hint?: boolean; onResult: (fair: boolean) => void }) {
  const [made, setMade] = useState<[Pt, Pt][]>([]);
  const [drag, setDrag] = useState<[Pt, Pt] | null>(null);
  const [verdict, setVerdict] = useState<'fair' | 'wobble' | null>(null);
  const reset = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(reset.current), []);

  const toPt = (e: React.PointerEvent<SVGSVGElement>): Pt => {
    const m = e.currentTarget.getScreenCTM();
    if (!m) return [0, 0];
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return [p.x, p.y];
  };
  const up = () => {
    if (!drag) return;
    const [a, b] = drag;
    setDrag(null);
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 50) return; // a tap, not a cut
    const all = [...made, drag];
    setMade(all);
    if (all.length < cuts) return;
    const fair = isFair(shares(food.poly, cutPieces(food.poly, all)), parts);
    setVerdict(fair ? 'fair' : 'wobble');
    onResult(fair);
    if (!fair)
      reset.current = setTimeout(() => {
        setMade([]);
        setVerdict(null);
      }, 1700);
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <motion.div animate={verdict === 'wobble' ? { rotate: [0, -6, 6, -4, 4, 0] } : { rotate: 0 }} transition={{ duration: 0.6 }}>
        <svg
          viewBox="-20 -20 240 240"
          className="h-64 w-64 cursor-crosshair touch-none select-none sm:h-72 sm:w-72"
          role="img"
          aria-label={`Fair Share Cutter: drag a straight line across the ${food.name} to cut it. ${cuts === 2 ? 'Two cuts.' : ''}`}
          onPointerDown={(e) => {
            if (verdict) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            const p = toPt(e);
            setDrag([p, p]);
          }}
          onPointerMove={(e) => drag && setDrag([drag[0], toPt(e)])}
          onPointerUp={up}
          onPointerCancel={() => setDrag(null)}
        >
          <circle cx="100" cy="104" r="114" fill="#26235C" opacity="0.08" />
          <circle cx="100" cy="100" r="114" fill="#F3F5F8" stroke="#C5CCD6" strokeWidth="3" />
          <circle cx="100" cy="100" r="100" fill="#fff" stroke="#E2E6EC" strokeWidth="2" />
          <FoodPieces food={food} cuts={made} gap={verdict === 'fair' ? 9 : made.length ? 4 : 0} glow={verdict === 'fair'} />
          {hint && !made.length && <motion.line x1={food.id === 'samosa' ? 100 : 6} y1={food.id === 'samosa' ? 4 : 100} x2={food.id === 'samosa' ? 100 : 194} y2={food.id === 'samosa' ? 196 : 100} stroke="#F6C667" strokeWidth="5" strokeDasharray="8 8" strokeLinecap="round" animate={{ opacity: [0.2, 0.9, 0.2] }} transition={{ duration: 1.6, repeat: Infinity }} />}
          {drag && (
            <g pointerEvents="none">
              <line x1={drag[0][0]} y1={drag[0][1]} x2={drag[1][0]} y2={drag[1][1]} stroke="#26235C" strokeWidth="3" strokeDasharray="6 5" strokeLinecap="round" />
              <g transform={`translate(${drag[1][0]} ${drag[1][1]}) rotate(${(Math.atan2(drag[1][1] - drag[0][1], drag[1][0] - drag[0][0]) * 180) / Math.PI})`}>
                <path d="M-4 -4 H22 L30 0 L22 4 H-4 Z" fill="#DDE3EA" stroke="#26235C" strokeWidth="1.5" />
                <rect x="-20" y="-4.5" width="16" height="9" rx="3" fill="#9E2259" stroke="#26235C" strokeWidth="1.5" />
              </g>
            </g>
          )}
        </svg>
      </motion.div>
      <p className="text-xs font-medium text-ink-muted">{verdict === 'fair' ? 'Fair!' : verdict === 'wobble' ? 'Wobble… try again!' : cuts > 1 ? `Cut ${made.length + 1} of ${cuts}: drag the knife across` : 'Drag the knife across'}</p>
    </div>
  );
}

function TiffinLid({ n, d }: { n: number; d: number }) {
  return (
    <motion.div initial={{ scale: 0.6, opacity: 0, rotate: -10 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 140, damping: 12 }} className="relative grid h-40 w-40 place-items-center rounded-full border-4 border-[#AEB8C2] bg-[radial-gradient(circle_at_35%_30%,#FFFFFF_0%,#E3E8EE_45%,#B9C3CD_100%)] shadow-[0_14px_24px_-12px_rgba(38,35,92,0.5)]" role="img" aria-label={`${n} over ${d}`}>
      <span className="absolute inset-3 rounded-full border border-white/70" aria-hidden="true" />
      <span className="flex flex-col items-center font-black leading-none text-ink" aria-hidden="true">
        <span className="text-5xl">{n}</span>
        <span className="my-1 h-1.5 w-14 rounded-full bg-primary-600" />
        <span className="text-5xl">{d}</span>
      </span>
    </motion.div>
  );
}

function VoiceNote({ text, onPlay }: { text: string; onPlay: () => void }) {
  return (
    <div className="w-full max-w-md rounded-2xl rounded-tl-sm bg-[#DCF8C6] p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#2F7A3B]">Voice note · Dadi</p>
      <div className="mt-2 flex items-center gap-3">
        <button type="button" onClick={onPlay} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#25D366] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600" aria-label="Play Dadi's voice note">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M4 2 L14 8 L4 14 Z" fill="currentColor" />
          </svg>
        </button>
        <div className="flex h-8 flex-1 items-center gap-[3px]" aria-hidden="true">
          {Array.from({ length: 28 }, (_, i) => (
            <span key={i} className="w-[3px] rounded-full bg-[#2F7A3B]/60" style={{ height: `${30 + ((i * 37) % 70)}%` }} />
          ))}
        </div>
      </div>
      <p className="mt-3 text-sm text-ink">&ldquo;{text}&rdquo;</p>
    </div>
  );
}
