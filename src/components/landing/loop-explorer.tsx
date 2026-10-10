'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/components/ui/cn';
import { BookOpenIcon, CalendarIcon, ChatBubbleIcon, GraduationCapIcon, UsersIcon, VideoIcon, CheckIcon } from '@/components/ui/icons';
import { StudentAvatar } from './characters';
import { Almo } from './almo';

// The full learning loop every student gets, each with a small animated scene.
const LOOP = [
  { icon: VideoIcon, title: 'Live one-on-one classes', body: 'Online, face to face with their own teacher. Every question gets asked, every answer is for your child.', scene: LiveScene },
  { icon: BookOpenIcon, title: 'Assignments after every class', body: 'Practice that locks in what was taught that day, checked by the same teacher.', scene: AssignmentScene },
  { icon: CalendarIcon, title: 'Weekly tests', body: 'Track progress week by week and catch gaps early, long before the real exam.', scene: TestScene },
  { icon: ChatBubbleIcon, title: 'Doubt-clearing sessions', body: 'Whenever your child gets stuck, they get help from the teacher who knows how they think.', scene: DoubtScene },
  { icon: GraduationCapIcon, title: 'Weekly mentoring', body: 'Strategy, time management and motivation, from someone who has faced the same pressure.', scene: MentoringScene },
  { icon: UsersIcon, title: 'No batches, ever', body: 'Pace, depth and style shaped around your child, so no one is rushed and no one is held back.', scene: OneToOneScene },
];

export function LoopExplorer() {
  const [active, setActive] = useState(0);
  const [auto, setAuto] = useState(true);

  // Walks through the loop on its own until someone picks a step.
  useEffect(() => {
    if (!auto) return;
    const t = setTimeout(() => setActive((a) => (a + 1) % LOOP.length), 6500);
    return () => clearTimeout(t);
  }, [active, auto]);

  const Scene = LOOP[active]!.scene;
  return (
    <div className="mt-12 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div role="tablist" aria-label="How we teach" className="flex flex-col gap-2">
        {LOOP.map((item, i) => (
          <button
            key={item.title}
            role="tab"
            type="button"
            aria-selected={i === active}
            onClick={() => {
              setAuto(false);
              setActive(i);
            }}
            className={cn(
              'group relative flex items-center gap-3 overflow-hidden rounded-xl border p-3 text-left transition-colors',
              i === active ? 'border-primary-300 bg-surface shadow-sm' : 'border-transparent hover:bg-surface/70',
            )}
          >
            <span
              className={cn(
                'flex h-10 w-10 flex-none items-center justify-center rounded-lg ring-1 ring-inset transition-colors',
                i === active ? 'bg-primary-600 text-white ring-primary-600' : 'bg-primary-50 text-primary-600 ring-primary-100',
              )}
            >
              <item.icon className="h-5 w-5" />
            </span>
            <span className="font-semibold text-ink">{item.title}</span>
            {/* Progress bar while the loop advances on its own */}
            {i === active && auto && <span key={active} className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-accent-bright" style={{ animation: 'loop-progress 6.5s linear both' }} />}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
        <div key={active} className="relative flex h-72 items-center justify-center bg-gradient-to-br from-primary-50 via-[#fdf2f7] to-accent-soft p-6">
          <Scene />
        </div>
        <div className="p-6">
          <h3 className="text-lg font-semibold text-ink">{LOOP[active]!.title}</h3>
          <p className="mt-1 leading-relaxed text-ink-muted">{LOOP[active]!.body}</p>
        </div>
      </div>
    </div>
  );
}

const delay = (s: number) => ({ animationDelay: `${s}s` });

function LiveScene() {
  return (
    <div className="flex items-end gap-4">
      <div className="relative w-40 overflow-hidden rounded-2xl border-2 border-white bg-white/70 shadow-md">
        <Almo view="head" mood="hello" talking className="block w-full" />
        <span className="absolute left-2 top-2 rounded-full bg-danger px-2 py-0.5 text-[10px] font-bold text-white">LIVE</span>
      </div>
      <div className="w-32 overflow-hidden rounded-2xl border-2 border-white bg-[#fdf3d8] shadow-md">
        <StudentAvatar className="block w-full" />
      </div>
    </div>
  );
}

function AssignmentScene() {
  const rows = ['Q1  Factorise x² + 7x + 12', 'Q2  Solve 2x² − 8 = 0', 'Q3  Sum and product of roots', 'Q4  Word problem: the garden'];
  return (
    <div className="relative w-full max-w-sm rounded-xl bg-white p-4 shadow-md">
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.08em] text-ink-subtle">Today’s practice</p>
      <ul className="flex flex-col gap-2.5">
        {rows.map((r, i) => (
          <li key={r} className="flex items-center gap-3 text-sm text-ink">
            <span className="anim-pop flex h-5 w-5 flex-none items-center justify-center rounded-full bg-success text-white" style={delay(0.4 + i * 0.5)}>
              <CheckIcon className="h-3 w-3" />
            </span>
            {r}
          </li>
        ))}
      </ul>
      <span className="anim-pop absolute -right-3 -top-3 rotate-6 rounded-lg border-2 border-primary-600 bg-white px-2 py-1 text-xs font-bold text-primary-600" style={delay(2.6)}>
        Checked by your mentor ✓
      </span>
    </div>
  );
}

function TestScene() {
  const scores = [52, 60, 64, 71, 82];
  return (
    <div className="w-full max-w-sm rounded-xl bg-white p-4 shadow-md">
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.08em] text-ink-subtle">Weekly test scores</p>
      <div className="flex h-36 items-end gap-3">
        {scores.map((s, i) => (
          <div key={i} className="flex flex-1 flex-col items-center gap-1">
            <span className="anim-rise text-xs font-semibold tabular-nums text-ink" style={delay(0.3 + i * 0.25)}>
              {s}%
            </span>
            <div
              className={cn('anim-grow-y w-full rounded-t-md', i === scores.length - 1 ? 'bg-accent-bright' : 'bg-primary-300')}
              style={{ height: `${s}%`, ...delay(i * 0.25) }}
            />
            <span className="text-[11px] text-ink-subtle">W{i + 1}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function DoubtScene() {
  const chat: [boolean, string][] = [
    [false, 'I’m stuck on Q7 😕'],
    [true, 'Show me your first step.'],
    [false, '2x + 6 = 14, then?'],
    [true, 'Take 6 away, then divide by 2 ✓'],
    [false, 'x = 4!! Got it 🎉'],
  ];
  return (
    <div className="flex w-full max-w-sm flex-col gap-2">
      {chat.map(([mentor, text], i) => (
        <span
          key={i}
          className={cn(
            'anim-rise max-w-[80%] rounded-2xl px-3 py-2 text-sm shadow-sm',
            mentor ? 'self-start rounded-bl-sm bg-white text-ink' : 'self-end rounded-br-sm bg-primary-600 text-white',
          )}
          style={delay(i * 0.7)}
        >
          {text}
        </span>
      ))}
    </div>
  );
}

function MentoringScene() {
  const plan: [string, string][] = [
    ['Mon', 'Revise Physics, 45 min'],
    ['Wed', 'Mock test, then review'],
    ['Fri', 'Weak topic: Organic'],
    ['Sun', 'Rest and plan next week'],
  ];
  return (
    <div className="relative w-full max-w-sm rounded-xl bg-white p-4 shadow-md">
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.08em] text-ink-subtle">This week’s plan, with your mentor</p>
      <ul className="flex flex-col gap-2">
        {plan.map(([d, t], i) => (
          <li key={d} className="anim-rise flex items-center gap-3 text-sm" style={delay(0.3 + i * 0.45)}>
            <span className="w-10 flex-none rounded-md bg-primary-50 py-1 text-center text-xs font-semibold text-primary-700">{d}</span>
            <span className="text-ink">{t}</span>
          </li>
        ))}
      </ul>
      <span className="anim-pop absolute -bottom-3 -right-2 -rotate-6 rounded-full bg-accent-bright px-3 py-1 text-xs font-bold text-ink shadow" style={delay(2.3)}>
        You’ve got this! 💪
      </span>
    </div>
  );
}

function OneToOneScene() {
  return (
    <div className="flex w-full max-w-md items-center justify-center gap-6">
      <div className="flex flex-col items-center gap-2 opacity-70">
        <div className="grid grid-cols-6 gap-1.5 rounded-xl bg-white/70 p-3">
          {Array.from({ length: 24 }, (_, i) => (
            <span key={i} className="anim-pop h-3.5 w-3.5 rounded-full bg-line-strong" style={delay(i * 0.04)} />
          ))}
        </div>
        <span className="text-sm font-semibold text-ink-subtle line-through">1 teacher : 40</span>
      </div>
      <span className="text-2xl text-ink-subtle">→</span>
      <div className="anim-pop flex flex-col items-center gap-2" style={delay(1.2)}>
        <div className="flex items-end gap-1 rounded-xl bg-white p-2 shadow-md">
          <Almo view="head" mood="yay" className="w-20" />
          <StudentAvatar className="w-16" />
        </div>
        <span className="rounded-full bg-accent-bright px-3 py-0.5 text-sm font-bold text-ink">1 : 1</span>
      </div>
    </div>
  );
}
