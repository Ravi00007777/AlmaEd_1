'use client';

import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Button } from '@/components/ui/button';
import { cn } from '@/components/ui/cn';
import { Almo, type AlmoMood } from '@/components/landing/almo';
import { Confetti, useAlmo } from '@/components/landing/fraction-games';
import { playClip, preloadClips, unlockAudio } from '@/components/landing/device-voice';
import { CLASS_PRAISE, CLASS_VOICE, DOUBT_SORRY, OPENERS, voiceFile, type Lesson } from '@/components/landing/lessons';
import { VideoCall, type VoiceClip } from '@/components/landing/video-call';
import { canListen, listenOnce } from '@/components/landing/listen';
import { discussion } from '@/lib/doubt-discussion';
import type { Solution } from '@/lib/doubt-discussion';
import { CUTTER_ROUNDS, DADI_INTRO, DINNER_QUESTIONS, EPISODES, FOODS, HUNT_ROUNDS, HALWA_BOSS, HALWA_ROUNDS, MATTRESS_BOSS, MATTRESS_ROUNDS, PER_MATTRESS, PEG_BOSS, PEG_ROUNDS, POT_BOSS, POT_ROUNDS, QUILT_BOSS, QUILT_ROUNDS, ROOMS, SIP_BOSS, SIP_ROUNDS, TWIN_BOSS, TWIN_ROUNDS, area, cutPieces, roomLines, dadiLine, eighths, gcd, isFair, more, onFraction, rightCards, shares, twins, type Card, byMisses, type Choice, type Food, type Misconception, type Frac, type HalwaRound, type HuntRound, type MattressRound, type PegRound, type PegThing, type PotRound, type Pt, type QuiltRound } from '@/lib/big-day';
import { STORY_VIDEOS } from '@/lib/story-videos';
import { saveBeat, saveRoomDone } from './actions';

// The ideas this child has missed so far (the finale asks about them first).
const MissesCtx = createContext<Partial<Record<Misconception, number>>>({});

// Almo's Big Day at Home: the house and Dadi's train (the map), and the rooms built so far, each the same
// loop (src/lib/big-day.ts): the hook video, a question, three rounds of its game, Almo's mistake, the big
// job, the secret code and Dadi's voice note. Game words only: no marks, no red crosses; a try that isn't
// there yet wobbles and the child tries again at once.

export function BigDay({ name, done: saved, misses }: { name: string; done: number[]; misses: Partial<Record<Misconception, number>> }) {
  const [done, setDone] = useState(saved);
  const finish = (room: number) => {
    setDone((d) => [...new Set([...d, room])]);
    void saveRoomDone(room);
  };
  const [room, setRoom] = useState<number | null>(null);
  if (room !== null) return (
    <MissesCtx.Provider value={misses}>
      <EpisodePlayer key={room} room={room} name={name} onFinish={() => finish(room)} onLeave={() => setRoom(null)} />
    </MissesCtx.Provider>
  );
  return (
    <div className="flex flex-col gap-5">
      <TrainTracker stops={done.length} />
      <House name={name} done={done} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ROOMS.map((r, i) => {
          // A room opens once the one before it is ready (the day runs in order).
          const open = i < EPISODES.length && (i === 0 || done.includes(i - 1));
          return (
            <StickyNote key={r.title} n={i + 1} title={r.title} where={`${r.room} · ${r.time}`} note={r.note} done={done.includes(i)} open={open} tilt={i % 2 ? 1.2 : -1.2}>
              {open ? (
                <Button
                  size="sm"
                  onClick={() => {
                    unlockAudio(); // inside the tap, so Almo can speak
                    setRoom(i);
                  }}
                >
                  {done.includes(i) ? 'Play again' : 'Peel the note'}
                </Button>
              ) : (
                <span className="text-xs font-semibold text-ink-subtle">{i < EPISODES.length ? `After room ${i}` : 'Opens soon'}</span>
              )}
            </StickyNote>
          );
        })}
      </div>
    </div>
  );
}

// ---- The map ----

function StickyNote({ n, title, where, note, done, open, tilt, children }: { n: number; title: string; where: string; note: string; done: boolean; open: boolean; tilt: number; children: React.ReactNode }) {
  return (
    <div className={cn('relative flex flex-col gap-2 rounded-sm bg-[#FFF4B8] p-4 pt-6 shadow-[0_10px_18px_-10px_rgba(38,35,92,0.45)]', !open && !done && 'opacity-70')} style={{ rotate: `${tilt}deg` }}>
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

// ---- A room: the same loop every time, with the room's own pictures and game ----

type Beat = 'hook' | 'ask' | 'play' | 'mistake' | 'boss' | 'code' | 'dadi';

/** What a room shows at each beat (the lines are in EPISODES). `done(ok, line?)` reports a try; `line` replaces the next hint. */
type Done = (ok: boolean, line?: string) => void;
type RoomViews = {
  game: string;
  askPicture: (answered: 'right' | 'other' | null) => React.ReactNode;
  play: (round: number, tries: number, done: Done) => React.ReactNode;
  playLabel: (round: number) => string;
  mistakePicture: React.ReactNode;
  boss: (done: Done) => React.ReactNode;
  bossLabel: string;
  code: (said: number, name: string) => React.ReactNode;
};

function EpisodePlayer({ room, name, onFinish, onLeave }: { room: number; name: string; onFinish: () => void; onLeave: () => void }) {
  const ep = EPISODES[room]!;
  const views = VIEWS[room]!;
  const info = ROOMS[room]!;
  const hook = STORY_VIDEOS.find((v) => v.id === `big-day-${room + 1}`);
  const [sound, setSound] = useState(true);
  const almo = useAlmo(sound);
  const [beat, setBeat] = useState<Beat>(hook ? 'hook' : 'ask');
  const [mood, setMood] = useState<AlmoMood>('hello');
  const [round, setRound] = useState(0);
  const [tries, setTries] = useState(0);
  const [burst, setBurst] = useState(0);
  const [busy, setBusy] = useState(false);
  const [answered, setAnswered] = useState<'right' | 'other' | null>(null);
  const [said, setSaid] = useState(0); // code lines said so far
  const [asking, setAsking] = useState(false);
  useEffect(() => preloadClips([DADI_INTRO, ...roomLines(room)].map((text) => voiceFile({ who: 'mentor', text }, CLASS_VOICE))), [room]);
  // Loads the server's voice now (like joining the AI class), so a doubt's first answer isn't kept waiting for it.
  useEffect(() => void fetch('/api/lesson/voice?warm=1').catch(() => {}), []);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (beat === 'ask') ask(); // the room opens on its question when there is no video yet
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Almo says lines one after another; false if the child moved on meanwhile.
  const says = async (...lines: string[]) => {
    setBusy(true);
    for (const l of lines) if (!(await almo.say(l))) return false;
    setBusy(false);
    return true;
  };
  const ask = () => {
    setBeat('ask');
    setMood('hmm');
    void says(ep.ask.line);
  };
  const go = async (b: Beat) => {
    setBeat(b);
    setTries(0);
    setAnswered(null);
    if (b === 'play') {
      setMood('hello');
      setRound(0);
      void says(ep.rounds[0]!);
    } else if (b === 'mistake') {
      setMood('hello');
      void says(ep.mistake.line);
    } else if (b === 'boss') {
      setMood('keep-going');
      void says(ep.boss.ask);
    } else if (b === 'code') {
      setMood('yay');
      setSaid(0);
      for (const [i, l] of ep.code.entries()) {
        setSaid(i + 1);
        if (!(await says(l))) return;
      }
    } else if (b === 'dadi') {
      setMood('hello');
      onFinish();
      void says(DADI_INTRO, dadiLine(room), ep.next);
    }
  };
  const win = () => {
    setBurst((n) => n + 1);
    setMood('yay');
  };
  const choose = async (c: Choice, i: number, then: Beat) => {
    if (busy) return;
    const right = i === c.right;
    setAnswered(right ? 'right' : 'other');
    if (right) {
      win();
      if (then === 'boss') void saveBeat(room, 'mistake', 0, tries);
    } else {
      setMood('hmm');
      setTries((t) => t + 1);
    }
    if (!(await says(...(right ? c.yes : c.no)))) return;
    if (right || !c.retry) void go(then);
    else setAnswered(null);
  };
  const played: Done = async (ok, line) => {
    if (ok) {
      win();
      void saveBeat(room, 'round', round, tries);
      if (!(await says(ep.wins[round]!))) return;
      if (round + 1 < ep.rounds.length) {
        setRound(round + 1);
        setTries(0);
        setMood('hello');
        void says(ep.rounds[round + 1]!);
      } else void go('mistake');
    } else {
      setMood('hmm');
      setTries((t) => t + 1);
      void says(line ?? ep.hints[Math.min(tries, ep.hints.length - 1)]!);
    }
  };
  const bossed: Done = async (ok, line) => {
    if (ok) {
      win();
      void saveBeat(room, 'boss', 0, tries);
      if (await says(ep.boss.win)) void go('code');
    } else {
      setMood('hmm');
      setTries((t) => t + 1);
      void says(line ?? ep.boss.hint);
    }
  };
  const leave = () => {
    almo.hush();
    onLeave();
  };

  const beats: { id: Beat; label: string }[] = [
    ...(hook ? [{ id: 'hook' as const, label: 'The note' }] : []),
    { id: 'ask', label: 'Look' },
    { id: 'play', label: views.game },
    { id: 'mistake', label: "Almo's turn" },
    { id: 'boss', label: 'The big job' },
    { id: 'code', label: 'Secret code' },
    { id: 'dadi', label: 'Dadi' },
  ];
  const at = beats.findIndex((b) => b.id === beat);
  const choice = (c: Choice, then: Beat) => (
    <div className="flex flex-wrap justify-center gap-3">
      {c.options.map((o, i) => (
        <Button key={o} size="lg" variant={i === 0 ? 'outline' : 'primary'} disabled={busy || answered !== null} onClick={() => choose(c, i, then)}>
          {o}
        </Button>
      ))}
    </div>
  );
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-accent">
            Room {room + 1} · {info.room} · {info.time}
          </p>
          <p className="text-xl font-bold text-ink">{info.title}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => setSound((s) => !s)} aria-pressed={sound}>
            {sound ? 'Sound on' : 'Sound off'}
          </Button>
          <Button
            variant={asking ? 'primary' : 'secondary'}
            size="sm"
            aria-expanded={asking}
            onClick={() => {
              almo.hush();
              video.current?.pause(); // the hook video holds while a doubt is answered
              setAsking((a) => !a);
            }}
          >
            Ask Almo
          </Button>
          <Button variant="outline" size="sm" onClick={leave}>
            Back to the house
          </Button>
        </div>
      </div>
      <ol className="flex gap-1.5 overflow-x-auto pb-1" aria-label={`Room ${room + 1} jobs`}>
        {beats.map((b, i) => (
          <li
            key={b.id}
            aria-current={i === at ? 'step' : undefined}
            className={cn('shrink-0 rounded-full px-3 py-1 text-xs font-semibold', i < at ? 'bg-success-soft text-success' : i === at ? 'bg-primary-600 text-white' : 'bg-surface-muted text-ink-subtle')}
          >
            {b.label}
          </li>
        ))}
      </ol>
      {asking && <AskAlmo topic={`${info.title}: ${info.idea}`} name={name} sound={sound} onClose={() => setAsking(false)} />}

      {beat === 'hook' && hook ? (
        <div className="overflow-hidden rounded-2xl border border-line bg-ink">
          <video ref={video} src={`/videos/${hook.id}.mp4`} className="aspect-video w-full" controls autoPlay playsInline muted={!sound} onEnded={ask} onError={ask}>
            {hook.lines.join(' ')}
          </video>
          <div className="flex items-center justify-between gap-3 bg-surface px-4 py-3">
            <p className="text-sm text-ink-muted">Mummy&apos;s sticky note: &ldquo;{info.note}&rdquo;</p>
            <Button size="sm" variant="ghost" onClick={ask}>
              Skip
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
          <div className="relative overflow-hidden rounded-2xl border border-line bg-[linear-gradient(180deg,#FFF8EC_0%,#FBEBD3_100%)] p-4 sm:p-6">
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-[repeating-linear-gradient(90deg,#E8D2B0_0_60px,#E2C9A3_60px_120px)] opacity-60" aria-hidden="true" />
            <Confetti burst={burst} />
            <div className="relative flex flex-col items-center gap-4">
              {beat === 'ask' && (
                <>
                  {views.askPicture(answered)}
                  {choice(ep.ask, 'play')}
                </>
              )}
              {beat === 'play' && (
                <>
                  <p className="text-sm font-semibold text-ink-muted">
                    {views.game} · {round + 1} of {ep.rounds.length}: {views.playLabel(round)}
                  </p>
                  {views.play(round, tries, played)}
                </>
              )}
              {beat === 'mistake' && (
                <>
                  {views.mistakePicture}
                  {choice(ep.mistake, 'boss')}
                </>
              )}
              {beat === 'boss' && (
                <>
                  <p className="text-sm font-semibold text-ink-muted">The big job: {views.bossLabel}</p>
                  {views.boss(bossed)}
                </>
              )}
              {beat === 'code' && (
                <>
                  <p className="text-sm font-semibold text-ink-muted">Almo&apos;s secret code</p>
                  {views.code(said, name)}
                  <Button disabled={busy} onClick={() => go('dadi')}>
                    The {info.room.toLowerCase()} is ready
                  </Button>
                </>
              )}
              {beat === 'dadi' && (
                <div className="flex flex-col items-center gap-5 py-4">
                  <VoiceNote text={info.dadi} onPlay={() => void says(dadiLine(room))} />
                  <p className="text-center text-sm text-ink-muted">The {info.room.toLowerCase()} lights up, and Dadi&apos;s train moves one stop closer.</p>
                  <Button onClick={leave}>Back to the house</Button>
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

const PEOPLE = ['Mummy', 'Papa', 'Chhotu', 'Almo'];
const VIEWS: RoomViews[] = [
  // 1. Tiffin Trouble: Fair Share Cutter.
  {
    game: 'Fair Share Cutter',
    askPicture: (answered) => (
      <>
        <Chhotu says="Hey! Mine is the tiny one!" />
        <Plate>
          <FoodPieces food={FOODS.paratha} cuts={TORN} gap={10} stack={answered === 'other'} />
        </Plate>
      </>
    ),
    play: (round, tries, done) => <Cutter key={round} food={FOODS[CUTTER_ROUNDS[round]!]} parts={2} hint={tries > 1} onResult={(ok) => done(ok)} />,
    playLabel: (round) => `the ${FOODS[CUTTER_ROUNDS[round]!].name}`,
    mistakePicture: (
      <>
        <p className="text-sm font-semibold text-ink-muted">Almo cut the roti. Two halves?</p>
        <Plate>
          <FoodPieces food={FOODS.roti} cuts={[[[0, 64], [200, 64]]]} gap={10} />
        </Plate>
      </>
    ),
    boss: (done) => (
      <>
        <div className="flex gap-3 text-xs font-semibold text-ink">
          {PEOPLE.map((p) => (
            <span key={p} className="rounded-full bg-white/80 px-3 py-1 shadow-sm">
              {p}
            </span>
          ))}
        </div>
        <Cutter food={FOODS.paratha} parts={4} cuts={2} onResult={(ok) => done(ok)} />
      </>
    ),
    bossLabel: 'four fair pieces, two cuts',
    code: (said) => (
      <div className="flex flex-wrap items-center justify-center gap-6">
        <TiffinLid n={1} d={2} />
        <AnimatePresence>{said >= 2 && <TiffinLid key="q" n={1} d={4} />}</AnimatePresence>
      </div>
    ),
  },
  // 2. Dadi's Quilt: Colour the Quilt.
  {
    game: 'Colour the Quilt',
    askPicture: () => <Patches d={8} cols={4} look="quilt" faded />,
    play: (round, _tries, done) => <QuiltGame key={round} round={QUILT_ROUNDS[round]!} onResult={(ok) => done(ok)} />,
    playLabel: (round) => ({ quilt: "Dadi's quilt", tiles: 'the floor tiles', chocolate: 'a chocolate bar' })[QUILT_ROUNDS[round]!.look],
    mistakePicture: (
      <>
        <Patches d={8} cols={4} look="quilt" painted={[0, 2, 5].reduce((m, i) => ({ ...m, [i]: 'yellow' }), {})} />
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold text-ink-muted">Almo&apos;s card:</span>
          <FractionCard n={8} d={3} />
        </div>
      </>
    ),
    boss: (done) => <QuiltBoss onResult={done} />,
    bossLabel: '3 yellow, 2 red, and what is still white?',
    code: (said) => (
      <div className="flex flex-wrap items-center justify-center gap-6">
        <FractionCard n={3} d={8} big />
        <div className="flex flex-col gap-3 text-sm">
          <p className={cn('rounded-xl bg-white/80 px-4 py-2 transition-opacity', said >= 1 ? 'opacity-100' : 'opacity-0')}>
            <b className="text-primary-700">Top: numerator</b> · how many we coloured
          </p>
          <p className={cn('rounded-xl bg-white/80 px-4 py-2 transition-opacity', said >= 2 ? 'opacity-100' : 'opacity-0')}>
            <b className="text-primary-700">Bottom: denominator</b> · how many equal parts in all
          </p>
        </div>
      </div>
    ),
  },
  // 3. The Clothesline: Peg It.
  {
    game: 'Peg It',
    askPicture: () => (
      <>
        <Chhotu says="Three fourths of the way, so it misses the tank's shadow!" />
        <Clothesline round={{ max: 1, per: 4, things: [] }} />
      </>
    ),
    play: (round, _tries, done) => <PegIt key={round} round={PEG_ROUNDS[round]!} onResult={done} />,
    playLabel: (round) => `the ${PEG_ROUNDS[round]!.things[0]!.thing}`,
    mistakePicture: (
      <>
        <p className="text-sm font-semibold text-ink-muted">Almo pegged one half here. Right?</p>
        <Clothesline round={{ max: 2, per: 2, things: [] }} hung={[{ tick: 3, thing: { thing: 'sock', n: 1, d: 2 }, label: '1/2' }]} />
      </>
    ),
    boss: (done) => <PegIt round={PEG_BOSS} onResult={done} />,
    bossLabel: 'shawl at 1/4, sock at 3/4, towel at 1 1/4',
    code: (said) => (
      <Clothesline
        round={{ max: 2, per: 4, things: [] }}
        hung={[
          { tick: 3, thing: PEG_BOSS.things[1]!, label: '3/4' },
          ...(said >= 2 ? [{ tick: 5, thing: PEG_BOSS.things[2]!, label: '5/4' }] : []),
        ]}
        hops={said >= 2 ? 5 : 3}
      />
    ),
  },
  // 4. Pizza Twins: Twin Finder.
  {
    game: 'Twin Finder',
    askPicture: () => (
      <>
        <Chhotu says="I want the bigger pizza!" />
        <div className="flex flex-wrap justify-center gap-6">
          <Pizza slices={4} />
          <Pizza slices={8} />
        </div>
      </>
    ),
    play: (round, _tries, done) => {
      const r = TWIN_ROUNDS[round]!;
      return r.kind === 'match' ? <TwinMatch key={round} of={r.of} slices={r.slices} onResult={done} /> : <TwinShrink key={round} of={r.of} onResult={done} />;
    },
    playLabel: (round) => (TWIN_ROUNDS[round]!.kind === 'match' ? 'colour the same amount' : 'the shrink ray'),
    mistakePicture: (
      <div className="flex flex-wrap justify-center gap-8">
        {[
          { who: 'Chhotu ate', slices: 4, eaten: 2 },
          { who: 'Almo ate', slices: 8, eaten: 4 },
        ].map((p) => (
          <div key={p.who} className="flex flex-col items-center gap-2">
            <Pizza slices={p.slices} eaten={p.eaten} />
            <span className="flex items-center gap-2 text-sm font-semibold text-ink">
              {p.who} <FractionCard n={p.eaten} d={p.slices} />
            </span>
          </div>
        ))}
      </div>
    ),
    boss: (done) => <TwinBoss onResult={done} />,
    bossLabel: 'every twin of one half',
    code: (said) => (
      <div className="flex flex-col items-center gap-4">
        <div className="flex flex-wrap items-center justify-center gap-3 text-3xl font-black text-ink">
          {([[1, 2], [2, 4], [4, 8]] as Frac[]).map(([n, d], i) => (
            <span key={d} className="flex items-center gap-3">
              {i > 0 && '='}
              <span className="flex flex-col items-center gap-2">
                <Pizza slices={d} topped={n} size={96} />
                <FractionCard n={n} d={d} />
              </span>
            </span>
          ))}
        </div>
        {said >= 2 && (
          <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl bg-white/80 px-4 py-2 text-sm text-ink">
            <b className="text-primary-700">Shrink ray:</b> 4/8 → divide top and bottom by 4 → 1/2
          </motion.p>
        )}
      </div>
    ),
  },
  // 5. Sip Showdown: Bigger or Smaller Sip.
  {
    game: 'Bigger or Smaller Sip',
    askPicture: () => (
      <div className="flex flex-wrap items-end justify-center gap-10">
        <Glass of={[3, 4]} label="Chhotu's" />
        <Glass of={[5, 8]} label="Almo's" />
      </div>
    ),
    play: (round, _tries, done) => <SipPick key={round} pair={SIP_ROUNDS[round]!} onResult={done} />,
    playLabel: (round) => ['the same lines', 'twins help', 'different lines'][round]!,
    mistakePicture: (
      <div className="flex flex-wrap items-end justify-center gap-10">
        <Glass of={[1, 8]} label="1/8" />
        <Glass of={[1, 4]} label="1/4" />
        <span className="self-center rotate-3 rounded-sm bg-[#FFF4B8] px-4 py-3 font-[Caveat,cursive] text-2xl font-bold text-ink shadow">Almo: 1/8 is more!</span>
      </div>
    ),
    boss: (done) => <SipOrder onResult={done} />,
    bossLabel: 'four glasses, the least to the most',
    code: (said) => (
      <div className="flex flex-col items-center gap-4 text-2xl font-black text-ink">
        <span className="flex items-center gap-3">
          <FractionCard n={2} d={5} /> &lt; <FractionCard n={4} d={5} />
        </span>
        {said >= 2 && (
          <motion.span initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-3">
            <FractionCard n={1} d={8} /> &lt; <FractionCard n={1} d={4} />
          </motion.span>
        )}
      </div>
    ),
  },
  // 6. Guest Beds: Fill the Mattresses.
  {
    game: 'Fill the Mattresses',
    askPicture: () => (
      <div className="flex flex-wrap items-center justify-center gap-6">
        <Mattress seated={[0, 1, 2, 3]} />
        <div className="flex gap-1" aria-label="Three cousins standing">
          {[4, 5, 6].map((i) => (
            <Cousin key={i} i={i} />
          ))}
        </div>
      </div>
    ),
    play: (round, _tries, done) => <Mattresses key={round} round={MATTRESS_ROUNDS[round]!} onResult={done} />,
    playLabel: (round) => `${MATTRESS_ROUNDS[round]!.cousins} cousins`,
    mistakePicture: (
      <div className="flex flex-wrap items-center justify-center gap-6">
        <Mattress seated={[0, 1, 2, 3]} />
        <Mattress seated={[0]} first={4} />
        <div className="flex flex-col items-center gap-1">
          <div className="flex gap-1">
            {[5, 6].map((i) => (
              <Cousin key={i} i={i} />
            ))}
          </div>
          <span className="text-xs font-semibold text-ink-muted">standing!</span>
        </div>
      </div>
    ),
    boss: (done) => <Mattresses round={MATTRESS_BOSS} onResult={done} pickAll />,
    bossLabel: 'eleven children, two cards',
    code: (said) => (
      <div className="flex flex-wrap items-center justify-center gap-5 text-3xl font-black text-ink">
        <span className="flex flex-col items-center gap-2">
          <FractionCard n={7} d={4} big />
          <span className="text-sm font-semibold text-primary-700">improper fraction</span>
        </span>
        {said >= 2 && (
          <motion.span initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} className="flex items-center gap-5">
            =
            <span className="flex flex-col items-center gap-2">
              <MixedCard card={{ w: 1, n: 3, d: 4 }} big />
              <span className="text-sm font-semibold text-primary-700">mixed fraction</span>
            </span>
          </motion.span>
        )}
      </div>
    ),
  },
  // 7. Dadi's Halwa: Recipe Mixer.
  {
    game: 'Recipe Mixer',
    askPicture: () => (
      <div className="flex flex-wrap items-center justify-center gap-6">
        <RecipeCard rows={[['Suji', [1, 2]]]} />
        <div className="flex gap-3">
          <Scoop of={[1, 4]} />
          <Scoop of={[1, 8]} />
        </div>
      </div>
    ),
    play: (round, _tries, done) => <RecipeMixer key={round} round={HALWA_ROUNDS[round]!} onResult={done} />,
    playLabel: (round) => ['the ghee', 'the suji', 'the spill'][round]!,
    mistakePicture: (
      <div className="flex flex-wrap items-center justify-center gap-6">
        <Jug level={6} wrongMark={(2 / 6) * 8} />
        <span className="rotate-3 rounded-sm bg-[#FFF4B8] px-4 py-3 font-[Caveat,cursive] text-2xl font-bold text-ink shadow">Almo: 1/2 + 1/4 = 2/6</span>
      </div>
    ),
    boss: (done) => <RecipeMixer round={HALWA_BOSS} onResult={done} />,
    bossLabel: 'suji, sugar and ghee in one jug',
    code: (said) => (
      <div className="flex flex-col items-center gap-3 text-2xl font-black text-ink">
        <span className="flex items-center gap-3">
          <FractionCard n={3} d={8} /> + <FractionCard n={2} d={8} /> = <FractionCard n={5} d={8} />
        </span>
        {said >= 2 && (
          <motion.span initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-center justify-center gap-3">
            <FractionCard n={1} d={2} /> + <FractionCard n={1} d={4} /> = <FractionCard n={2} d={4} /> + <FractionCard n={1} d={4} /> = <FractionCard n={3} d={4} />
          </motion.span>
        )}
      </div>
    ),
  },
  // 8. The Balcony Garden: Pot Sorter.
  {
    game: 'Pot Sorter',
    askPicture: () => (
      <div className="grid grid-cols-10 gap-1.5">
        {Array.from({ length: 20 }, (_, i) => (
          <Item key={i} thing="pot" />
        ))}
      </div>
    ),
    play: (round, _tries, done) => <PotSorter key={round} round={POT_ROUNDS[round]!} onResult={done} />,
    playLabel: (round) => `${POT_ROUNDS[round]!.total} ${POT_ROUNDS[round]!.thing}s`,
    mistakePicture: (
      <div className="flex flex-col items-center gap-2">
        <div className="grid grid-cols-10 gap-1.5">
          {Array.from({ length: 20 }, (_, i) => (
            <Item key={i} thing="pot" on={i < 3} />
          ))}
        </div>
        <span className="text-sm font-semibold text-ink-muted">Almo watered 3 pots</span>
      </div>
    ),
    boss: (done) => <PotSorter round={POT_BOSS} onResult={done} />,
    bossLabel: 'three eighths of 24 diyas',
    code: (said) => (
      <div className="flex flex-col items-center gap-3">
        <div className="flex gap-2">
          {[0, 1, 2, 3].map((g) => (
            <div key={g} className={cn('flex gap-1 rounded-xl p-1.5', said >= 2 && g < 3 ? 'bg-success-soft' : 'bg-white/70')}>
              {[0, 1, 2, 3, 4].map((k) => (
                <Item key={k} thing="pot" on={said >= 2 && g < 3} />
              ))}
            </div>
          ))}
        </div>
        <span className="flex items-center gap-3 text-2xl font-black text-ink">
          <FractionCard n={3} d={4} /> of 20 = {said >= 2 ? 15 : '?'}
        </span>
      </div>
    ),
  },
  // 9. Dadi Arrives: Mistake Hunt, the cousins' questions, the cake and the certificate.
  {
    game: 'Mistake Hunt',
    askPicture: () => (
      <div className="flex flex-wrap justify-center gap-4">
        {HUNT_ROUNDS.map((r, i) => (
          <span key={i} className={cn('rounded-sm bg-[#FFF4B8] px-4 py-3 font-[Caveat,cursive] text-2xl font-bold text-ink shadow', i % 2 ? 'rotate-2' : '-rotate-2')}>
            {r.note}
          </span>
        ))}
      </div>
    ),
    play: (round, _tries, done) => <MistakeHunt key={round} round={HUNT_ROUNDS[round]!} onResult={done} />,
    playLabel: (round) => ["the quilt's note", "the clothesline's note", "the halwa's note"][round]!,
    mistakePicture: <Cake pieces={[0.4, 0.2, 0.2, 0.2]} />,
    boss: (done) => <DinnerQuestions onResult={done} />,
    bossLabel: "the cousins' three questions",
    code: (said, name) => (
      <div className="flex flex-col items-center gap-5">
        <Cake pieces={Array(8).fill(1 / 8)} />
        {said >= 2 && <Certificate name={name} />}
      </div>
    ),
  },
];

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

// ---- Colour the Quilt ----

type Paint = 'on' | 'yellow' | 'red';
const PATCH_LOOK: Record<QuiltRound['look'], { base: string[]; paint: Record<Paint, string>; cell: string }> = {
  quilt: { base: ['#EDE6F4', '#E4EEF4', '#F5E8E2', '#E8F1E4'], paint: { on: '#FFD54A', yellow: '#FFD54A', red: '#E2574C' }, cell: 'h-16 w-16 rounded-md border-2 border-dashed border-[#B9A9C9]' },
  tiles: { base: ['#EFEAE4'], paint: { on: '#D9774B', yellow: '#D9774B', red: '#D9774B' }, cell: 'h-16 w-16 rounded-sm border border-[#CFC6BB]' },
  chocolate: { base: ['#6B3A1F'], paint: { on: '#F6C667', yellow: '#F6C667', red: '#F6C667' }, cell: 'h-12 w-14 rounded-[4px] border-2 border-[#4A2512] shadow-[inset_0_3px_0_rgba(255,255,255,0.12)]' },
};

/** A shape of d equal parts in a grid: tap a part to colour it (when `onTap`). */
function Patches({ d, cols, look, painted = {}, faded, onTap }: { d: number; cols: number; look: QuiltRound['look']; painted?: Record<number, Paint>; faded?: boolean; onTap?: (i: number) => void }) {
  const l = PATCH_LOOK[look];
  return (
    <div className={cn('grid gap-1.5 rounded-2xl p-3 shadow-[0_14px_26px_-14px_rgba(38,35,92,0.5)]', look === 'quilt' ? 'bg-[#F7F2EA]' : look === 'tiles' ? 'bg-[#DCD3C8]' : 'bg-[#4A2512]', faded && 'saturate-50')} style={{ gridTemplateColumns: `repeat(${cols}, auto)` }}>
      {Array.from({ length: d }, (_, i) => {
        const p = painted[i];
        const style = { background: p ? l.paint[p] : l.base[i % l.base.length] };
        return onTap ? (
          <motion.button key={i} type="button" whileTap={{ scale: 0.9 }} className={cn(l.cell, 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600')} style={style} onClick={() => onTap(i)} aria-label={`Part ${i + 1}${p ? ', coloured' : ''}`} aria-pressed={!!p} />
        ) : (
          <span key={i} className={l.cell} style={style} aria-hidden="true" />
        );
      })}
    </div>
  );
}

function FractionCard({ n, d, big }: { n: number; d: number; big?: boolean }) {
  return (
    <span className={cn('inline-flex flex-col items-center rounded-md bg-[#FFF4B8] font-black leading-none text-ink shadow-[0_8px_14px_-8px_rgba(38,35,92,0.5)]', big ? 'px-8 py-5 text-6xl' : 'px-4 py-2.5 text-3xl')} role="img" aria-label={`${n} over ${d}`}>
      <span aria-hidden="true">{n}</span>
      <span className={cn('my-1 rounded-full bg-primary-600', big ? 'h-1.5 w-16' : 'h-1 w-8')} aria-hidden="true" />
      <span aria-hidden="true">{d}</span>
    </span>
  );
}

const spread = (n: number, d: number) => Array.from({ length: n }, (_, i) => Math.floor((i * d) / n));

function QuiltGame({ round, onResult }: { round: QuiltRound; onResult: (ok: boolean) => void }) {
  const [painted, setPainted] = useState<Record<number, Paint>>(round.kind === 'read' ? Object.fromEntries(spread(round.n, round.d).map((i) => [i, 'on'])) : {});
  const [won, setWon] = useState(false);
  const count = Object.keys(painted).length;
  const tap = (i: number) =>
    setPainted((p) => {
      const next = { ...p };
      if (next[i]) delete next[i];
      else next[i] = 'on';
      return next;
    });
  const check = (ok: boolean) => {
    if (ok) setWon(true);
    onResult(ok);
  };
  return (
    <div className="flex flex-col items-center gap-4">
      <Patches d={round.d} cols={round.cols} look={round.look} painted={painted} onTap={round.kind === 'colour' && !won ? tap : undefined} />
      {round.kind === 'colour' ? (
        <div className="flex items-center gap-4">
          <p className="text-sm font-semibold text-ink">
            Coloured: {count} of {round.d}
          </p>
          <Button disabled={won || count === 0} onClick={() => check(count === round.n)}>
            Done
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap justify-center gap-4">
          {round.cards!.map(([n, d]) => (
            <button key={`${n}/${d}`} type="button" disabled={won} onClick={() => check(n === round.n && d === round.d)} className="rounded-md transition-transform hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 disabled:opacity-60">
              <FractionCard n={n} d={d} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** The quilt's big job: paint three yellow and two red, then pick the card for what is still white. */
function QuiltBoss({ onResult }: { onResult: Done }) {
  const [brush, setBrush] = useState<'yellow' | 'red'>('yellow');
  const [painted, setPainted] = useState<Record<number, Paint>>({});
  const [step, setStep] = useState<'paint' | 'card' | 'won'>('paint');
  const count = (c: Paint) => Object.values(painted).filter((p) => p === c).length;
  const tap = (i: number) =>
    setPainted((p) => {
      const next = { ...p };
      if (next[i] === brush) delete next[i];
      else next[i] = brush;
      return next;
    });
  return (
    <div className="flex flex-col items-center gap-4">
      {step === 'paint' && (
        <div className="flex gap-2" role="radiogroup" aria-label="Colour">
          {(['yellow', 'red'] as const).map((c) => (
            <button key={c} type="button" role="radio" aria-checked={brush === c} onClick={() => setBrush(c)} className={cn('flex min-h-[40px] items-center gap-2 rounded-full border-2 px-4 text-sm font-semibold capitalize', brush === c ? 'border-ink bg-white' : 'border-transparent bg-white/60')}>
              <span className="h-4 w-4 rounded-full" style={{ background: PATCH_LOOK.quilt.paint[c] }} />
              {c} · {count(c)}
            </button>
          ))}
        </div>
      )}
      <Patches d={QUILT_BOSS.d} cols={4} look="quilt" painted={painted} onTap={step === 'paint' ? tap : undefined} />
      {step === 'paint' ? (
        <Button
          disabled={!Object.keys(painted).length}
          onClick={() => {
            if (count('yellow') === QUILT_BOSS.yellow && count('red') === QUILT_BOSS.red) {
              setStep('card');
            } else onResult(false, EPISODES[1]!.hints[0]);
          }}
        >
          Done colouring
        </Button>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <p className="text-sm font-semibold text-ink">What part is still white?</p>
          <div className="flex flex-wrap justify-center gap-4">
            {QUILT_BOSS.cards.map(([n, d]) => (
              <button
                key={`${n}/${d}`}
                type="button"
                disabled={step === 'won'}
                onClick={() => {
                  const ok = n === QUILT_BOSS.d - QUILT_BOSS.yellow - QUILT_BOSS.red && d === QUILT_BOSS.d;
                  if (ok) setStep('won');
                  onResult(ok);
                }}
                className="rounded-md transition-transform hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 disabled:opacity-60"
              >
                <FractionCard n={n} d={d} />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ---- Peg It ----

const LINE = { x0: 70, x1: 730, y: 70 };
const tickX = (t: number, r: PegRound) => LINE.x0 + (t / (r.max * r.per)) * (LINE.x1 - LINE.x0);
const THING_LOOK: Record<PegThing['thing'], { fill: string; stripe: string; w: number; h: number }> = {
  shawl: { fill: '#9E2259', stripe: '#F6C667', w: 74, h: 96 },
  sock: { fill: '#4F8BD6', stripe: '#FFFFFF', w: 34, h: 70 },
  towel: { fill: '#2EC4A6', stripe: '#FFFFFF', w: 58, h: 80 },
};

function Thing({ x, thing, label }: { x: number; thing: PegThing['thing']; label?: string }) {
  const l = THING_LOOK[thing];
  return (
    <g transform={`translate(${x} ${LINE.y})`}>
      <path d={thing === 'sock' ? `M${-l.w / 2} 6 h${l.w} v${l.h - 22} q0 18 -18 18 h-${l.w} q-8 0 -8 -10 q0 -8 10 -8 h${l.w / 2 - 4} Z` : `M${-l.w / 2} 6 h${l.w} v${l.h} h-${l.w} Z`} fill={l.fill} stroke="#26235C" strokeWidth="2.5" strokeLinejoin="round" />
      <path d={`M${-l.w / 2} 26 h${l.w} M${-l.w / 2} 36 h${l.w}`} stroke={l.stripe} strokeWidth="4" opacity="0.8" />
      <rect x="-5" y="-12" width="10" height="26" rx="3" fill="#C98F5A" stroke="#26235C" strokeWidth="2" />
      {label && (
        <g transform={`translate(0 ${l.h + 34})`}>
          <rect x="-30" y="-20" width="60" height="38" rx="4" fill="#FFF4B8" stroke="#C9A93A" />
          <text y="7" textAnchor="middle" className="fill-ink text-[22px] font-black">
            {label}
          </text>
        </g>
      )}
    </g>
  );
}

/** The terrace clothesline from 0 to `max`, a small peg hole every gap; `hung` things on it; `hops` arcs from 0. */
function Clothesline({ round, hung = [], hops = 0, children }: { round: PegRound; hung?: { tick: number; thing: PegThing; label?: string }[]; hops?: number; children?: React.ReactNode }) {
  const ticks = round.max * round.per;
  return (
    <svg viewBox="0 0 800 260" className="h-auto w-full max-w-2xl touch-none select-none" role="img" aria-label={`A clothesline from 0 to ${round.max}, in ${ticks} equal gaps.`}>
      <rect x="0" y="200" width="800" height="60" fill="#E9D8C1" />
      <rect x="0" y="232" width="250" height="28" fill="#26235C" opacity="0.08" />
      {[LINE.x0, LINE.x1].map((x) => (
        <rect key={x} x={x - 7} y={LINE.y - 20} width="14" height="200" rx="4" fill="#8A6A4F" stroke="#26235C" strokeWidth="2" />
      ))}
      <line x1={LINE.x0} y1={LINE.y} x2={LINE.x1} y2={LINE.y} stroke="#26235C" strokeWidth="3" />
      {Array.from({ length: ticks + 1 }, (_, t) => (
        <g key={t}>
          <line x1={tickX(t, round)} y1={LINE.y - 8} x2={tickX(t, round)} y2={LINE.y + 8} stroke="#26235C" strokeWidth={t % round.per === 0 ? 4 : 2} />
          {t % round.per === 0 && (
            <text x={tickX(t, round)} y={LINE.y - 18} textAnchor="middle" className="fill-ink text-[26px] font-black">
              {t / round.per}
            </text>
          )}
        </g>
      ))}
      {Array.from({ length: hops }, (_, i) => (
        <motion.path key={i} d={`M${tickX(i, round)} ${LINE.y - 4} Q${(tickX(i, round) + tickX(i + 1, round)) / 2} ${LINE.y - 44} ${tickX(i + 1, round)} ${LINE.y - 4}`} fill="none" stroke="#F6C667" strokeWidth="4" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: i * 0.25, duration: 0.3 }} />
      ))}
      {hung.map((h, i) => (
        <Thing key={i} x={tickX(h.tick, round)} thing={h.thing.thing} label={h.label} />
      ))}
      {children}
    </svg>
  );
}

/** Drag the peg along the line (or use the arrow keys) and hang each thing at its fraction, one after another. */
function PegIt({ round, onResult }: { round: PegRound; onResult: Done }) {
  const ticks = round.max * round.per;
  const [hung, setHung] = useState<{ tick: number; thing: PegThing }[]>([]);
  const [tick, setTick] = useState(0);
  const [dragging, setDragging] = useState(false);
  const svg = useRef<SVGGElement>(null);
  const now = round.things[hung.length];
  const toTick = (e: React.PointerEvent) => {
    const m = (svg.current?.ownerSVGElement as SVGSVGElement | null)?.getScreenCTM();
    if (!m) return tick;
    const x = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()).x;
    return Math.max(0, Math.min(ticks, Math.round(((x - LINE.x0) / (LINE.x1 - LINE.x0)) * ticks)));
  };
  const hang = () => {
    if (!now) return;
    if (!onFraction(tick, round.per, now.n, now.d)) return onResult(false);
    const next = [...hung, { tick, thing: now }];
    setHung(next);
    setTick(0);
    if (next.length === round.things.length) onResult(true);
  };
  return (
    <div className="flex w-full flex-col items-center gap-3">
      {now && (
        <p className="text-sm font-semibold text-ink">
          Hang the {now.thing} at{' '}
          <span className="rounded bg-[#FFF4B8] px-2 py-0.5 font-black">
            {now.n > now.d ? `${Math.floor(now.n / now.d)} ${now.n % now.d}/${now.d}` : `${now.n}/${now.d}`}
          </span>
        </p>
      )}
      <Clothesline round={round} hung={hung}>
        {now && (
          <g
            ref={svg}
            tabIndex={0}
            role="slider"
            aria-label={`Peg for the ${now.thing}`}
            aria-valuemin={0}
            aria-valuemax={ticks}
            aria-valuenow={tick}
            aria-valuetext={`${tick} of ${round.per} gaps a whole`}
            className="cursor-grab outline-none focus-visible:[&>rect]:stroke-primary-600"
            onPointerDown={(e) => {
              (e.currentTarget as Element).setPointerCapture(e.pointerId);
              setDragging(true);
            }}
            onPointerMove={(e) => dragging && setTick(toTick(e))}
            onPointerUp={() => setDragging(false)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') setTick((t) => Math.min(ticks, t + 1));
              else if (e.key === 'ArrowLeft') setTick((t) => Math.max(0, t - 1));
              else if (e.key === 'Enter') hang();
              else return;
              e.preventDefault();
            }}
          >
            <motion.g initial={false} animate={{ x: tickX(tick, round) - tickX(0, round) }} transition={{ type: 'spring', stiffness: 400, damping: 30 }}>
              <rect x={tickX(0, round) - 34} y={LINE.y - 50} width="68" height="200" fill="transparent" />
              <Thing x={tickX(0, round)} thing={now.thing} />
            </motion.g>
          </g>
        )}
      </Clothesline>
      {now && <Button onClick={hang}>Hang it here</Button>}
    </div>
  );
}

// ---- Twin Finder ----

const wedgePath = (i: number, n: number, r: number) => {
  if (n === 1) return `M0 ${-r} A${r} ${r} 0 1 1 0 ${r} A${r} ${r} 0 1 1 0 ${-r} Z`;
  const a = (k: number) => (k / n) * 2 * Math.PI - Math.PI / 2;
  const p = (k: number) => `${(r * Math.cos(a(k))).toFixed(2)} ${(r * Math.sin(a(k))).toFixed(2)}`;
  return `M0 0 L${p(i)} A${r} ${r} 0 0 1 ${p(i + 1)} Z`;
};
const PEPPERONI: Pt[] = [[0.45, 0.35], [0.7, 0.62], [0.3, 0.7]];

/** A pizza in `slices` equal slices: the first `topped` covered in sauce and pepperoni (or the `on` set), the first `eaten` gone. */
function Pizza({ slices, topped = 0, on, eaten = 0, size = 150, onTap }: { slices: number; topped?: number; on?: Set<number>; eaten?: number; size?: number; onTap?: (i: number) => void }) {
  const r = 86;
  return (
    <svg viewBox="-100 -100 200 200" width={size} height={size} className="overflow-visible" role={onTap ? undefined : 'img'} aria-label={onTap ? undefined : `A pizza in ${slices} slices`}>
      <circle r="98" fill="#F3F5F8" stroke="#C5CCD6" strokeWidth="3" />
      {Array.from({ length: slices }, (_, i) => {
        if (i < eaten) return null;
        const top = on ? on.has(i) : i < topped;
        const mid = ((i + 0.5) / slices) * 2 * Math.PI - Math.PI / 2;
        const body = (
          <g>
            <path d={wedgePath(i, slices, r)} fill={top ? '#E2574C' : '#FFD77A'} stroke="#C4762E" strokeWidth="4" strokeLinejoin="round" />
            {top &&
              PEPPERONI.slice(0, slices > 4 ? 1 : 3).map(([d, t], k) => (
                <circle key={k} cx={Math.cos(mid + (t - 0.5) * (2 / slices)) * r * d} cy={Math.sin(mid + (t - 0.5) * (2 / slices)) * r * d} r={slices > 4 ? 7 : 9} fill="#9E2B25" />
              ))}
          </g>
        );
        return onTap ? (
          <g key={i} role="button" tabIndex={0} aria-pressed={top} aria-label={`Slice ${i + 1}`} className="cursor-pointer outline-none focus-visible:[&_path]:stroke-primary-600" onClick={() => onTap(i)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onTap(i))}>
            {body}
          </g>
        ) : (
          <g key={i}>{body}</g>
        );
      })}
      <circle r={r} fill="none" stroke="#C4762E" strokeWidth="9" opacity="0.9" />
    </svg>
  );
}

/** One pizza shows the amount; slice the other and top the same amount. */
function TwinMatch({ of: [n, d], slices, onResult }: { of: Frac; slices: number[]; onResult: Done }) {
  const [cut, setCut] = useState<number | null>(null);
  const [on, setOn] = useState<Set<number>>(new Set());
  const [won, setWon] = useState(false);
  const tap = (i: number) =>
    !won &&
    setOn((s) => {
      const next = new Set(s);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex flex-wrap items-end justify-center gap-8">
        <div className="flex flex-col items-center gap-2">
          <Pizza slices={d} topped={n} />
          <span className="text-xs font-semibold text-ink-muted">Chhotu&apos;s pizza</span>
        </div>
        <div className="flex flex-col items-center gap-2">
          <Pizza slices={cut ?? 1} on={on} onTap={cut ? tap : undefined} />
          <span className="text-xs font-semibold text-ink-muted">Your pizza</span>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {slices.map((sl) => (
          <Button
            key={sl}
            size="sm"
            variant={cut === sl ? 'primary' : 'outline'}
            disabled={won}
            onClick={() => {
              setCut(sl);
              setOn(new Set());
            }}
          >
            Cut in {sl}
          </Button>
        ))}
        <Button
          disabled={won || !cut || !on.size}
          onClick={() => {
            const ok = twins([on.size, cut!], [n, d]);
            if (ok) setWon(true);
            onResult(ok);
          }}
        >
          Same amount!
        </Button>
      </div>
    </div>
  );
}

/** The shrink ray divides the top and the bottom by the same number, until it can't. */
function TwinShrink({ of, onResult }: { of: Frac; onResult: Done }) {
  const [[n, d], setFrac] = useState<Frac>(of);
  const [zap, setZap] = useState(0);
  const [won, setWon] = useState(false);
  const shrink = () => {
    const g = gcd(n, d);
    if (g === 1) return setZap((z) => z - 1); // nothing to shrink: a fizzle
    const p = [2, 3, 5, 7].find((q) => g % q === 0) ?? g;
    setFrac([n / p, d / p]);
    setZap((z) => z + 1);
  };
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex items-center gap-6">
        <Pizza slices={d} topped={n} />
        <motion.span key={zap} initial={{ scale: zap ? 1.3 : 1, rotate: zap < 0 ? -8 : 0 }} animate={{ scale: 1, rotate: 0 }}>
          <FractionCard n={n} d={d} big />
        </motion.span>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Button variant="outline" disabled={won} onClick={shrink}>
          Shrink ray
        </Button>
        <Button
          disabled={won}
          onClick={() => {
            const ok = gcd(n, d) === 1;
            if (ok) setWon(true);
            onResult(ok, ok ? undefined : 'The shrink ray still works on it! Keep shrinking.');
          }}
        >
          This is the simplest twin
        </Button>
      </div>
    </div>
  );
}

function TwinBoss({ onResult }: { onResult: Done }) {
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [won, setWon] = useState(false);
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex items-center gap-3 text-sm font-semibold text-ink">
        Twins of <FractionCard n={TWIN_BOSS.of[0]} d={TWIN_BOSS.of[1]} />
      </div>
      <div className="grid grid-cols-3 gap-4">
        {TWIN_BOSS.cards.map(([n, d], i) => (
          <button
            key={i}
            type="button"
            disabled={won}
            aria-pressed={picked.has(i)}
            onClick={() =>
              setPicked((s) => {
                const next = new Set(s);
                if (next.has(i)) next.delete(i);
                else next.add(i);
                return next;
              })
            }
            className={cn('rounded-lg p-1 transition-transform hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600', picked.has(i) && 'ring-4 ring-success')}
          >
            <FractionCard n={n} d={d} />
          </button>
        ))}
      </div>
      <Button
        disabled={won || !picked.size}
        onClick={() => {
          const ok = TWIN_BOSS.cards.every((c, i) => picked.has(i) === twins(c, TWIN_BOSS.of));
          if (ok) setWon(true);
          onResult(ok);
        }}
      >
        Those are all the twins
      </Button>
    </div>
  );
}

// ---- Bigger or Smaller Sip ----

/** A tall steel tumbler with a mark at every 1/d, filled with lassi to n/d. */
function Glass({ of: [n, d], label, badge }: { of: Frac; label?: string; badge?: number }) {
  const id = useId().replace(/:/g, '');
  const H = 170;
  const top = 20 + H * (1 - n / d);
  return (
    <span className="relative flex flex-col items-center gap-2">
      <svg width="110" height="210" viewBox="0 0 110 210" aria-hidden="true">
        <defs>
          <clipPath id={id}>
            <path d="M12 20 L98 20 L90 190 L20 190 Z" />
          </clipPath>
        </defs>
        <path d="M12 20 L98 20 L90 190 L20 190 Z" fill="#EEF2F6" />
        <g clipPath={`url(#${id})`}>
          <motion.rect x="0" width="110" initial={{ y: 190, height: 0 }} animate={{ y: top, height: 190 - top }} transition={{ type: 'spring', stiffness: 70, damping: 16 }} fill="#FFF4D6" />
          <motion.rect x="0" width="110" height="6" initial={{ y: 190 }} animate={{ y: top }} transition={{ type: 'spring', stiffness: 70, damping: 16 }} fill="#FFFFFF" />
        </g>
        {Array.from({ length: d - 1 }, (_, i) => (
          <line key={i} x1="16" x2="30" y1={20 + (H * (i + 1)) / d} y2={20 + (H * (i + 1)) / d} stroke="#7D8894" strokeWidth="2" />
        ))}
        <path d="M12 20 L98 20 L90 190 L20 190 Z" fill="none" stroke="#7D8894" strokeWidth="4" strokeLinejoin="round" />
        <path d="M24 30 L30 180" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.7" />
      </svg>
      {badge !== undefined && <span className="absolute -top-2 right-0 grid h-8 w-8 place-items-center rounded-full bg-primary-600 text-sm font-black text-white">{badge}</span>}
      {label && <span className="text-sm font-semibold text-ink">{label}</span>}
    </span>
  );
}

function SipPick({ pair, onResult }: { pair: [Frac, Frac]; onResult: Done }) {
  const [won, setWon] = useState<number | null>(null);
  return (
    <div className="flex flex-wrap items-end justify-center gap-10">
      {pair.map((f, i) => (
        <button
          key={i}
          type="button"
          disabled={won !== null}
          aria-label={`Glass ${i + 1}: ${f[0]} over ${f[1]} full`}
          onClick={() => {
            const ok = more(f, pair[1 - i]!);
            if (ok) setWon(i);
            onResult(ok);
          }}
          className={cn('rounded-2xl p-3 transition-transform hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600', won === i && 'ring-4 ring-success')}
        >
          <Glass of={f} label={`${f[0]}/${f[1]}`} />
        </button>
      ))}
    </div>
  );
}

function SipOrder({ onResult }: { onResult: Done }) {
  const [order, setOrder] = useState<number[]>([]);
  const [won, setWon] = useState(false);
  const reset = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(reset.current), []);
  const tap = (i: number) => {
    if (won || order.includes(i)) return;
    const next = [...order, i];
    setOrder(next);
    if (next.length < SIP_BOSS.length) return;
    const ok = next.every((g, k) => k === 0 || more(SIP_BOSS[g]!, SIP_BOSS[next[k - 1]!]!));
    if (ok) setWon(true);
    else reset.current = setTimeout(() => setOrder([]), 1400);
    onResult(ok);
  };
  return (
    <div className="flex flex-wrap items-end justify-center gap-6">
      {SIP_BOSS.map((f, i) => (
        <button key={i} type="button" onClick={() => tap(i)} aria-label={`Glass ${f[0]} over ${f[1]} full${order.includes(i) ? `, number ${order.indexOf(i) + 1}` : ''}`} className="rounded-2xl p-2 transition-transform hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600">
          <Glass of={f} label={`${f[0]}/${f[1]}`} badge={order.includes(i) ? order.indexOf(i) + 1 : undefined} />
        </button>
      ))}
    </div>
  );
}

// ---- Fill the Mattresses ----

const SKIN = ['#C98A5E', '#B07150', '#D9A07A', '#9C6544', '#E0B08A'];
const SHIRT = ['#4F8BD6', '#9E2259', '#2EC4A6', '#F6C667', '#FF6B5B', '#8B6FD6'];
function Cousin({ i, small }: { i: number; small?: boolean }) {
  const z = small ? 30 : 40;
  return (
    <svg width={z} height={z} viewBox="0 0 40 40" aria-hidden="true">
      <path d="M6 40 Q6 28 20 27 Q34 28 34 40 Z" fill={SHIRT[i % SHIRT.length]} />
      <circle cx="20" cy="17" r="11" fill={SKIN[i % SKIN.length]} stroke="#26235C" strokeWidth="1.5" />
      <path d="M9 15 Q11 5 20 5 Q30 5 31 15 Q25 10 20 10 Q14 10 9 15 Z" fill="#26235C" />
      <circle cx="16" cy="18" r="1.4" fill="#26235C" />
      <circle cx="24" cy="18" r="1.4" fill="#26235C" />
    </svg>
  );
}

/** A floor mattress with four spots; `seated` spots have a cousin (numbered from `first`). */
function Mattress({ seated, first = 0, onTap }: { seated: number[]; first?: number; onTap?: (spot: number) => void }) {
  const full = seated.length === PER_MATTRESS;
  return (
    <div className={cn('relative grid grid-cols-2 gap-1.5 rounded-2xl border-4 bg-[repeating-linear-gradient(45deg,#FDF1F4_0_10px,#F8DCE4_10px_20px)] p-2 transition-colors', full ? 'border-success' : 'border-[#C9A9B6]')}>
      {Array.from({ length: PER_MATTRESS }, (_, k) => {
        const who = seated.includes(k) ? <Cousin i={first + k} small /> : null;
        return onTap ? (
          <button key={k} type="button" onClick={() => onTap(k)} aria-label={`Spot ${k + 1}${who ? ', taken' : ''}`} className="grid h-12 w-12 place-items-center rounded-lg border-2 border-dashed border-[#C9A9B6] bg-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600">
            {who}
          </button>
        ) : (
          <span key={k} className="grid h-12 w-12 place-items-center rounded-lg border-2 border-dashed border-[#C9A9B6] bg-white/70">
            {who}
          </span>
        );
      })}
      {seated.length > 0 && (
        <span className={cn('absolute -right-3 -top-3 rounded-full px-2 py-0.5 text-xs font-black text-white', full ? 'bg-success' : 'bg-primary-600')}>{full ? '1' : `${seated.length}/${PER_MATTRESS}`}</span>
      )}
    </div>
  );
}

function MixedCard({ card, big }: { card: Card; big?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {card.w > 0 && <span className={cn('font-black text-ink', big ? 'text-6xl' : 'text-3xl')}>{card.w}</span>}
      <FractionCard n={card.n} d={card.d} big={big} />
    </span>
  );
}

/** Seat every cousin (tap a spot), then pick the card that says how many mattresses; `pickAll`: every card that does. */
function Mattresses({ round, onResult, pickAll }: { round: MattressRound; onResult: Done; pickAll?: boolean }) {
  const count = Math.ceil(round.cousins / PER_MATTRESS) + 1;
  const [seated, setSeated] = useState<Set<number>>(new Set());
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [won, setWon] = useState(false);
  const right = rightCards(round);
  const tap = (spot: number) =>
    !won &&
    setSeated((s) => {
      const next = new Set(s);
      if (next.has(spot)) next.delete(spot);
      else if (next.size < round.cousins) next.add(spot);
      return next;
    });
  const all = seated.size === round.cousins;
  const finish = (ok: boolean) => {
    if (ok) setWon(true);
    onResult(ok);
  };
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex min-h-[44px] flex-wrap justify-center gap-1" aria-live="polite">
        {Array.from({ length: round.cousins - seated.size }, (_, i) => (
          <Cousin key={i} i={seated.size + i} />
        ))}
        {all && <span className="self-center text-sm font-semibold text-success">Everyone has a spot!</span>}
      </div>
      <div className="flex flex-wrap justify-center gap-5">
        {Array.from({ length: count }, (_, m) => (
          <Mattress
            key={m}
            first={m * PER_MATTRESS}
            seated={Array.from({ length: PER_MATTRESS }, (_, k) => k).filter((k) => seated.has(m * PER_MATTRESS + k))}
            onTap={(k) => tap(m * PER_MATTRESS + k)}
          />
        ))}
      </div>
      {all && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col items-center gap-3">
          <p className="text-sm font-semibold text-ink">{pickAll ? 'Pick both cards that say how many mattresses' : 'How many mattresses did we use?'}</p>
          <div className="flex flex-wrap justify-center gap-4">
            {round.cards.map((c, i) => (
              <button
                key={i}
                type="button"
                disabled={won}
                aria-pressed={pickAll ? picked.has(i) : undefined}
                onClick={() => {
                  if (!pickAll) return finish(right.includes(c));
                  setPicked((s) => {
                    const next = new Set(s);
                    if (next.has(i)) next.delete(i);
                    else next.add(i);
                    return next;
                  });
                }}
                className={cn('rounded-lg p-1 transition-transform hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600', picked.has(i) && 'ring-4 ring-success')}
              >
                <MixedCard card={c} />
              </button>
            ))}
          </div>
          {pickAll && (
            <Button disabled={won || !picked.size} onClick={() => finish(round.cards.every((c, i) => picked.has(i) === right.includes(c)))}>
              Those two
            </Button>
          )}
        </motion.div>
      )}
    </div>
  );
}

// ---- Recipe Mixer ----

const JUG_MARKS: Record<number, string> = { 2: '1/4', 4: '1/2', 6: '3/4', 8: '1 cup' };
/** A one-cup measuring jug, a mark every eighth, filled to `level` eighths; `wrongMark`: Almo's dashed line. */
function Jug({ level, wrongMark }: { level: number; wrongMark?: number }) {
  const y = (e: number) => 200 - e * 20;
  const lv = Math.min(level, 8);
  return (
    <svg width="170" height="230" viewBox="0 0 170 230" role="img" aria-label={`A jug filled to ${level} eighths of a cup`}>
      <path d="M30 30 H120 L116 210 H34 Z" fill="#F4F7FA" />
      <motion.rect x="30" width="92" initial={false} animate={{ y: y(lv), height: 210 - y(lv) }} transition={{ type: 'spring', stiffness: 90, damping: 15 }} fill="#F2D58A" />
      {Array.from({ length: 8 }, (_, i) => i + 1).map((e) => (
        <g key={e}>
          <line x1="30" x2={e % 2 ? 44 : 56} y1={y(e) + 10} y2={y(e) + 10} stroke="#7D8894" strokeWidth="2" />
          {JUG_MARKS[e] && (
            <text x="128" y={y(e) + 15} className="fill-ink text-[13px] font-bold">
              {JUG_MARKS[e]}
            </text>
          )}
        </g>
      ))}
      {wrongMark !== undefined && <line x1="26" x2="124" y1={y(wrongMark) + 10} y2={y(wrongMark) + 10} stroke="#9E2259" strokeWidth="3" strokeDasharray="6 4" />}
      <path d="M30 30 H120 L116 210 H34 Z M120 60 Q150 70 140 120 L118 130" fill="none" stroke="#7D8894" strokeWidth="4" strokeLinejoin="round" />
    </svg>
  );
}

function Scoop({ of: [n, d], onClick, disabled }: { of: Frac; onClick?: () => void; disabled?: boolean }) {
  const body = (
    <span className="flex flex-col items-center gap-1">
      <svg width={d === 4 ? 70 : 52} height="44" viewBox="0 0 70 44" aria-hidden="true">
        <path d="M4 8 H50 Q50 40 27 40 Q4 40 4 8 Z" fill="#DDE3EA" stroke="#7D8894" strokeWidth="3" />
        <rect x="48" y="8" width="20" height="7" rx="3" fill="#9E2259" />
      </svg>
      <span className="text-xs font-black text-ink">
        {n}/{d} cup
      </span>
    </span>
  );
  return onClick ? (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={`Pour a ${n} over ${d} cup scoop`} className="rounded-xl bg-white/80 px-3 py-2 shadow-sm transition-transform hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 disabled:opacity-60">
      {body}
    </button>
  ) : (
    body
  );
}

function RecipeCard({ rows }: { rows: [string, Frac][] }) {
  return (
    <div className="rotate-[-2deg] rounded-md bg-white p-4 shadow-[0_10px_18px_-10px_rgba(38,35,92,0.45)]">
      <p className="font-[Caveat,cursive] text-2xl font-bold text-primary-700">Dadi&apos;s recipe</p>
      {rows.map(([what, [n, d]], i) => (
        <p key={i} className="flex items-center justify-between gap-6 text-sm font-semibold text-ink">
          {what}
          <span className="font-black">
            {n}/{d} cup
          </span>
        </p>
      ))}
    </div>
  );
}

function RecipeMixer({ round, onResult }: { round: HalwaRound; onResult: Done }) {
  const start = round.kind === 'left' ? eighths(round.start) : 0;
  const [level, setLevel] = useState(start);
  const [won, setWon] = useState(false);
  useEffect(() => {
    if (round.kind !== 'left') return;
    const t = setTimeout(() => setLevel(eighths(round.start) - eighths(round.spill)), 1400); // the spill
    return () => clearTimeout(t);
  }, [round]);
  const finish = (ok: boolean, line?: string) => {
    if (ok) setWon(true);
    onResult(ok, line);
  };
  if (round.kind === 'left')
    return (
      <div className="flex flex-col items-center gap-4">
        <motion.div animate={level < start ? { rotate: [0, -14, 0] } : {}} transition={{ duration: 0.8 }}>
          <Jug level={level} />
        </motion.div>
        <div className="flex flex-wrap justify-center gap-4">
          {round.cards.map((c, i) => (
            <button key={i} type="button" disabled={won || level === start} onClick={() => finish(eighths(c) === level)} className="rounded-md transition-transform hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 disabled:opacity-60">
              <FractionCard n={c[0]} d={c[1]} />
            </button>
          ))}
        </div>
      </div>
    );
  const target = round.parts.reduce((s, [, p]) => s + eighths(p), 0);
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex flex-wrap items-center justify-center gap-6">
        <RecipeCard rows={round.parts} />
        <Jug level={level} />
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        {round.scoops.map((sc) => (
          <Scoop
            key={sc[1]}
            of={sc}
            disabled={won}
            onClick={() => {
              const next = level + eighths(sc);
              if (next > 8) {
                setLevel(0);
                onResult(false, 'Oops, it spilled over the top! Start again, one scoop at a time.');
              } else setLevel(next);
            }}
          />
        ))}
        <Button variant="ghost" disabled={won || !level} onClick={() => setLevel(0)}>
          Empty the jug
        </Button>
        <Button disabled={won || !level} onClick={() => finish(level === target)}>
          That is the right amount
        </Button>
      </div>
    </div>
  );
}

// ---- Pot Sorter ----

/** A pot (watered when on), a slipper (put away), a marigold (picked) or a diya (lit). */
function Item({ thing, on }: { thing: PotRound['thing']; on?: boolean }) {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" className={cn('transition-opacity', thing === 'slipper' && on && 'opacity-30')}>
      {thing === 'pot' && (
        <>
          <path d="M14 13 Q8 4 11 2 Q14 6 14 13 Q15 5 19 3 Q20 8 14 13" fill={on ? '#2F8F5B' : '#8BB174'} />
          <path d="M6 13 H22 L19 26 H9 Z" fill="#C9653A" stroke="#26235C" strokeWidth="1.2" />
          {on && <circle cx="22" cy="6" r="2.4" fill="#4F8BD6" />}
        </>
      )}
      {thing === 'slipper' && <path d="M9 3 Q15 2 15 9 L15 24 Q12 27 9 24 Z M9 9 Q12 6 15 9" fill="#9E2259" stroke="#26235C" strokeWidth="1.2" />}
      {thing === 'marigold' && (
        <>
          {Array.from({ length: 8 }, (_, k) => (
            <circle key={k} cx={14 + 7 * Math.cos((k * Math.PI) / 4)} cy={14 + 7 * Math.sin((k * Math.PI) / 4)} r="4.5" fill={on ? '#FF9F1C' : '#FFC46B'} />
          ))}
          <circle cx="14" cy="14" r="4.5" fill="#E07B00" />
        </>
      )}
      {thing === 'diya' && (
        <>
          <path d="M3 17 Q14 28 25 17 Z" fill="#C9653A" stroke="#26235C" strokeWidth="1.2" />
          {on && <path d="M14 15 Q9 9 14 2 Q19 9 14 15 Z" fill="#FFB61E" />}
        </>
      )}
    </svg>
  );
}

const DOING: Record<PotRound['thing'], string> = { pot: 'Water these', slipper: 'Put these away', marigold: 'Pick these', diya: 'Light these' };

/** Make equal groups of the things (choose how many), choose groups, then (the big job) say how many. */
function PotSorter({ round, onResult }: { round: PotRound; onResult: Done }) {
  const [groups, setGroups] = useState<number | null>(null);
  const [chosen, setChosen] = useState<Set<number>>(new Set());
  const [step, setStep] = useState<'sort' | 'count' | 'won'>('sort');
  const size = groups ? round.total / groups : round.total;
  const done = (ok: boolean, line?: string) => {
    if (ok) setStep('won');
    onResult(ok, line);
  };
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex flex-wrap justify-center gap-2">
        {round.groups.map((g) => (
          <Button
            key={g}
            size="sm"
            variant={groups === g ? 'primary' : 'outline'}
            disabled={step !== 'sort'}
            onClick={() => {
              setGroups(g);
              setChosen(new Set());
            }}
          >
            {g} equal groups
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {Array.from({ length: groups ?? 1 }, (_, g) => {
          const on = chosen.has(g);
          const items = Array.from({ length: size }, (_, k) => <Item key={k} thing={round.thing} on={on} />);
          return groups ? (
            <motion.button
              key={`${groups}-${g}`}
              type="button"
              layout
              disabled={step !== 'sort'}
              aria-pressed={on}
              aria-label={`Group ${g + 1} of ${size}`}
              onClick={() =>
                setChosen((s) => {
                  const next = new Set(s);
                  if (next.has(g)) next.delete(g);
                  else next.add(g);
                  return next;
                })
              }
              className={cn('flex max-w-[180px] flex-wrap justify-center gap-1 rounded-xl border-2 p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600', on ? 'border-success bg-success-soft' : 'border-dashed border-line-strong bg-white/70')}
            >
              {items}
            </motion.button>
          ) : (
            <div key="all" className="flex max-w-md flex-wrap justify-center gap-1">
              {items}
            </div>
          );
        })}
      </div>
      {step === 'sort' && (
        <Button
          disabled={!groups || !chosen.size}
          onClick={() => {
            const ok = groups === round.d && chosen.size === round.n;
            if (!ok) return onResult(false);
            if (round.counts) setStep('count');
            else done(true);
          }}
        >
          {DOING[round.thing]}
        </Button>
      )}
      {step !== 'sort' && round.counts && (
        <div className="flex flex-col items-center gap-2">
          <p className="text-sm font-semibold text-ink">How many are lit?</p>
          <div className="flex gap-3">
            {round.counts.map((c) => (
              <Button key={c} variant="outline" disabled={step === 'won'} onClick={() => done(c === (round.total / round.d) * round.n, c === round.n ? 'That is how many groups. How many diyas are in those groups?' : undefined)}>
                {c}
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ---- Room 9: Mistake Hunt, the cousins' questions, the cake and the certificate ----

function MistakeHunt({ round, onResult }: { round: HuntRound; onResult: Done }) {
  const [won, setWon] = useState(false);
  return (
    <div className="flex flex-col items-center gap-4">
      <span className="-rotate-2 rounded-sm bg-[#FFF4B8] px-5 py-3 font-[Caveat,cursive] text-3xl font-bold text-ink shadow">
        <s className="decoration-primary-600 decoration-2">{round.note}</s>
      </span>
      {round.kind === 'peg' ? (
        <PegIt round={round.peg} onResult={onResult} />
      ) : (
        <div className="flex flex-wrap justify-center gap-4">
          {round.cards.map((c, i) => (
            <button
              key={i}
              type="button"
              disabled={won}
              onClick={() => {
                const ok = twins(c, round.right);
                if (ok) setWon(true);
                onResult(ok);
              }}
              className="rounded-md transition-transform hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 disabled:opacity-60"
            >
              <FractionCard n={c[0]} d={c[1]} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function DinnerQuestions({ onResult }: { onResult: Done }) {
  const misses = useContext(MissesCtx);
  const [questions] = useState(() => byMisses(DINNER_QUESTIONS, misses));
  const [q, setQ] = useState(0);
  const [won, setWon] = useState(false);
  const now = questions[q]!;
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex gap-1.5" aria-label={`Question ${q + 1} of ${questions.length}`}>
        {questions.map((_, i) => (
          <span key={i} className={cn('h-2.5 w-8 rounded-full', i < q || won ? 'bg-success' : i === q ? 'bg-primary-600' : 'bg-line-strong')} />
        ))}
      </div>
      <div className="flex items-center gap-3">
        <Cousin i={q + 2} />
        <p className="rounded-2xl rounded-bl-sm bg-white px-4 py-2 font-semibold text-ink shadow-sm">{now.ask}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        {now.answers.map((a) => (
          <Button
            key={a}
            size="lg"
            variant="outline"
            disabled={won}
            onClick={() => {
              if (a !== now.right) return onResult(false);
              if (q + 1 < questions.length) setQ(q + 1);
              else {
                setWon(true);
                onResult(true);
              }
            }}
          >
            {a}
          </Button>
        ))}
      </div>
    </div>
  );
}

/** Dadi's welcome cake from above, cut into pieces of the given shares (they add up to one). */
function Cake({ pieces }: { pieces: number[] }) {
  const r = 86;
  let at = -Math.PI / 2;
  return (
    <svg viewBox="-110 -110 220 220" width="220" height="220" role="img" aria-label={`A cake cut into ${pieces.length} pieces`}>
      <circle r="104" fill="#F3F5F8" stroke="#C5CCD6" strokeWidth="3" />
      {pieces.map((share, i) => {
        const a0 = at;
        const a1 = (at += share * 2 * Math.PI);
        const mid = (a0 + a1) / 2;
        const p = (a: number) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
        return (
          <motion.g key={i} initial={{ x: 0, y: 0 }} animate={{ x: Math.cos(mid) * 6, y: Math.sin(mid) * 6 }} transition={{ delay: 0.3 + i * 0.08 }}>
            <path d={`M0 0 L${p(a0)} A${r} ${r} 0 ${share > 0.5 ? 1 : 0} 1 ${p(a1)} Z`} fill="#F7C8D4" stroke="#FFFFFF" strokeWidth="3" strokeLinejoin="round" />
            <circle cx={Math.cos(mid) * r * 0.7} cy={Math.sin(mid) * r * 0.7} r="7" fill="#C93A52" />
          </motion.g>
        );
      })}
      <circle r={r} fill="none" stroke="#9E2259" strokeWidth="6" strokeDasharray="4 6" />
    </svg>
  );
}

function Certificate({ name }: { name: string }) {
  return (
    <motion.div initial={{ scale: 0.6, opacity: 0, rotate: -6 }} animate={{ scale: 1, opacity: 1, rotate: -2 }} transition={{ type: 'spring', stiffness: 120, damping: 12 }} className="relative w-full max-w-sm rounded-md border-4 border-double border-accent bg-white px-6 py-5 text-center shadow-[0_16px_30px_-14px_rgba(38,35,92,0.5)]">
      <span className="absolute -top-3 left-1/2 h-6 w-20 -translate-x-1/2 rotate-2 bg-[#FFF4B8]/90" aria-hidden="true" />
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-accent">Certificate</p>
      <p className="mt-1 font-[Caveat,cursive] text-4xl font-bold text-primary-700">Home Helper</p>
      <p className="mt-2 text-2xl font-black text-ink">{name}</p>
      <p className="mt-2 text-sm text-ink-muted">Got the whole house ready for Dadi, one fraction at a time.</p>
      <p className="mt-3 text-sm font-semibold text-ink">Dadi, Almo, Mummy, Papa and Chhotu</p>
    </motion.div>
  );
}

// ---- Ask Almo: a doubt any time, said or typed, answered as a little class in the call (like the AI class's doubts) ----

type Line = { who: 'mentor' | 'student'; text: string; url: string };
function AskAlmo({ topic, name, sound, onClose }: { topic: string; name: string; sound: boolean; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [state, setState] = useState<'idle' | 'listening' | 'asking' | 'answered'>('idle');
  const [sorry, setSorry] = useState('');
  const [answer, setAnswer] = useState<{ lesson: Lesson; lines: Line[] } | null>(null);
  const [n, setN] = useState(0);
  // The opener ("Good question!") plays the moment a doubt is asked; the answer's first line waits for it.
  const opener = useRef<Promise<unknown>>(Promise.resolve());
  const listen = useRef<() => void>(() => {});
  useEffect(() => () => listen.current(), []);

  const ask = async (text: string) => {
    if (text.length < 3 || state === 'asking') return;
    if (sound) unlockAudio(); // inside the tap, so the answer can be spoken
    setState('asking');
    setSorry('');
    setAnswer(null);
    opener.current = sound ? playClip(voiceFile({ who: 'mentor', text: OPENERS[n % OPENERS.length]! }, CLASS_VOICE)).done : Promise.resolve();
    setN((k) => k + 1);
    let data: { solution?: Solution; lines?: Line[]; fallback?: string } = {};
    try {
      const res = await fetch('/api/lesson', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: text, topic, lang: 'en' }) });
      data = await res.json();
    } catch {
      data = { fallback: 'error' };
    }
    if (!data.solution) {
      setSorry(DOUBT_SORRY[data.fallback ?? 'error'] ?? DOUBT_SORRY.error!);
      return setState('idle');
    }
    const solution = data.solution;
    setAnswer({
      lesson: { key: 'doubt', chip: 'Doubt', subject: solution.subject, title: `Your doubt: ${solution.title}`, praise: CLASS_PRAISE, clips: CLASS_VOICE, steps: [{ who: 'student', text }, ...discussion(solution)] },
      lines: data.lines ?? [],
    });
    setQ('');
    setState('answered');
  };
  const speak = async () => {
    if (state === 'asking' || state === 'listening') return;
    if (sound) unlockAudio();
    setState('listening');
    const l = listenOnce();
    listen.current = l.stop;
    const [heard] = await l.heard;
    setState('idle');
    if (heard) void ask(heard.slice(0, 300));
    else setSorry('I didn\u2019t hear you. Check the mic is allowed, then try again or type your doubt.');
  };
  // The question (step 0) is shown, not said, once the opener ends; then each line's voice from /api/lesson.
  const voice = (i: number): Promise<VoiceClip | null> => {
    if (i === 0) return opener.current.then(() => null);
    const line = answer?.lines[i - 1];
    return Promise.resolve(line ? { url: line.url, text: line.text, who: line.who } : null);
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
      {answer && state === 'answered' ? (
        <VideoCall key={n} lesson={answer.lesson} studentName={name} sound={sound} voice={voice} interactive initialStep={1} onFinished={() => setState('idle')} />
      ) : (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void ask(q.trim());
          }}
        >
          <label htmlFor="ask-almo" className="text-sm font-semibold text-ink">
            Ask Almo a doubt
          </label>
          <textarea id="ask-almo" value={q} onChange={(e) => setQ(e.target.value)} maxLength={300} rows={2} placeholder="e.g. Why must the pieces be the same size?" className="w-full rounded-xl border border-line-strong bg-surface px-3 py-2 text-ink placeholder:text-ink-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600" />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" disabled={state === 'asking' || q.trim().length < 3}>
              {state === 'asking' ? 'Almo is thinking…' : 'Ask'}
            </Button>
            {canListen() && (
              <Button type="button" variant="outline" disabled={state === 'asking'} onClick={speak} aria-pressed={state === 'listening'}>
                {state === 'listening' ? 'Listening…' : 'Speak your doubt'}
              </Button>
            )}
            <Button type="button" variant="ghost" onClick={onClose}>
              Back to the room
            </Button>
          </div>
          {sorry && (
            <p className="text-sm text-ink" aria-live="polite">
              {sorry}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
