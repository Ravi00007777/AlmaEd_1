'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { CheckIcon } from '@/components/ui/icons';
import { cn } from '@/components/ui/cn';
import { VideoCall, type VoiceClip } from './video-call';
import { AskAlmo } from './almo-live';
import { preloadClips } from './device-voice';
import type { AlmoMood } from './almo';
import { LESSONS, type Lesson } from './lessons';
import type { Solution } from '@/lib/ai-lesson';

const SUBJECTS = ['JEE Physics', 'NEET Biology', 'Board Maths', 'JEE Chemistry', 'Ivy League essays'];
const DOUBTS = ['how do I factorise x² − 5x + 6?', 'what is Newton’s second law?', 'how many moles in 18 g of water?', 'explain photosynthesis'];
const SYMBOLS = [
  { s: 'π', c: 'left-[4%] top-[18%] text-primary-200', d: '0s' },
  { s: '√x', c: 'left-[44%] top-[8%] text-accent-bright', d: '1.2s' },
  { s: 'Σ', c: 'left-[30%] bottom-[10%] text-primary-200', d: '2.1s' },
  { s: '⚛', c: 'right-[3%] top-[6%] text-accent-bright', d: '0.6s' },
  { s: '∫', c: 'right-[46%] bottom-[4%] text-primary-100', d: '1.7s' },
  { s: '★', c: 'left-[2%] bottom-[6%] text-accent-bright', d: '2.6s' },
];

/** Types each word out, holds it, deletes it, moves to the next. */
function useTypewriter(words: string[], hold = 1600) {
  const [text, setText] = useState('');
  useEffect(() => {
    let w = 0;
    let i = 0;
    let deleting = false;
    let t: ReturnType<typeof setTimeout>;
    const tick = () => {
      const word = words[w]!;
      i += deleting ? -1 : 1;
      setText(word.slice(0, i));
      if (!deleting && i === word.length) {
        deleting = true;
        t = setTimeout(tick, hold);
      } else if (deleting && i === 0) {
        deleting = false;
        w = (w + 1) % words.length;
        t = setTimeout(tick, 300);
      } else {
        t = setTimeout(tick, deleting ? 35 : 70);
      }
    };
    t = setTimeout(tick, 400);
    return () => clearTimeout(t);
  }, [words, hold]);
  return text;
}

export function Hero() {
  const subject = useTypewriter(SUBJECTS);
  const placeholder = useTypewriter(DOUBTS, 2200);
  const [question, setQuestion] = useState('');
  const [lesson, setLesson] = useState<Lesson>(LESSONS[0]!);
  const [run, setRun] = useState(0);
  const [autoplay, setAutoplay] = useState(true);
  const [solution, setSolution] = useState<Solution & { question: string }>();
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState<string>();
  const [sound, setSound] = useState(false);
  const [typing, setTyping] = useState(false);
  const [almo, setAlmo] = useState<{ mood: AlmoMood; say?: string }>({ mood: 'hello' });

  // Almo by the ask box thinks while the visitor types.
  useEffect(() => {
    if (!question) return;
    setTyping(true);
    const t = setTimeout(() => setTyping(false), 1200);
    return () => clearTimeout(t);
  }, [question]);

  // Sound on: download every built-in lesson's clips (about 50 KB a line) so switching topics is
  // instant too. Lines not recorded yet are skipped and use the device voice.
  useEffect(() => {
    if (!sound) return;
    preloadClips(LESSONS.flatMap((l) => l.steps.map((_, i) => `/voice/${l.key}-${i}.m4a`)));
  }, [sound]);

  // A cheer or a "let's take it live" settles back to a smile.
  useEffect(() => {
    if (almo.mood === 'hello') return;
    const t = setTimeout(() => setAlmo((a) => ({ ...a, mood: 'hello' })), 5000);
    return () => clearTimeout(t);
  }, [almo]);

  // The built-in lessons have recorded voices; a line not recorded yet uses the device voice.
  const voice = useCallback(
    (i: number): Promise<VoiceClip | null> => {
      const s = lesson.steps[i];
      if (!s) return Promise.resolve(null);
      const url = LESSONS.some((l) => l.key === lesson.key) ? `/voice/${lesson.key}-${i}.m4a` : undefined;
      return Promise.resolve({ url, text: s.text, who: s.who });
    },
    [lesson],
  );
  const callRef = useRef<HTMLDivElement>(null);

  function play(next: Lesson) {
    setAutoplay(false);
    setLesson(next);
    setRun((r) => r + 1);
    // On a phone the call sits below the form: bring it into view.
    if (window.innerWidth < 1024) callRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-primary-50 via-canvas to-canvas" />
      {SYMBOLS.map((x) => (
        <span key={x.s} aria-hidden="true" className={cn('anim-float pointer-events-none absolute hidden select-none text-4xl font-bold sm:block', x.c)} style={{ animationDelay: x.d }}>
          {x.s}
        </span>
      ))}

      <div className="relative z-10 mx-auto grid max-w-6xl items-center gap-12 px-4 pb-24 pt-12 lg:items-start sm:px-6 lg:grid-cols-[1fr_1.05fr] lg:pt-16">
        <div className="flex flex-col items-start gap-6">
          <span className="inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1 text-xs font-semibold text-primary-700 shadow-xs ring-1 ring-primary-200">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            Taught by IITians &amp; Ivy League students
          </span>
          <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight text-ink sm:text-5xl">
            One mentor.
            <br />
            One student.
            <br />
            <span className="text-primary-600">Real progress.</span>
          </h1>
          <p className="text-lg text-ink-muted">
            Live 1-on-1 classes for{' '}
            <span className="font-semibold text-ink">
              {subject}
              <span className="anim-caret ml-0.5 inline-block h-5 w-[2px] translate-y-1 bg-primary-600" aria-hidden="true" />
            </span>
          </p>

          {/* Ask a doubt: plays it in the cartoon class on the right */}
          <AskAlmo mood={typing || asking ? 'hmm' : almo.mood} say={almo.say} />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const q = question.trim();
              if (!q || asking) return;
              setNote(undefined);
              setSolution(undefined);
              setAsking(true);
              setAlmo({ mood: 'hmm', say: 'Ooh, good one! Working it out…' });
              fetch('/api/lesson', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: q }) })
                .then((r) => r.json())
                .then((data: { solution?: Solution; left?: number; fallback?: string }) => {
                  if (data.solution) {
                    setSolution({ question: q, ...data.solution });
                    setAlmo({ mood: 'yay', say: 'Here’s how to solve it!' });
                    if (data.left === 0) setNote('That was your last AI answer for today.');
                  } else {
                    setAlmo({ mood: 'keep-going', say: 'Let’s take this one up in a live class!' });
                    setNote(
                      data.fallback === 'limit'
                        ? 'You’ve used today’s 3 AI answers. Your mentor can take this up live.'
                        : data.fallback === 'off-topic'
                          ? 'That doesn’t look like a study doubt. Try a question from your syllabus.'
                          : 'Couldn’t answer that just now. Please try again, or talk to us.',
                    );
                  }
                })
                .catch(() => {
                  setAlmo({ mood: 'keep-going', say: 'Let’s take this one up in a live class!' });
                  setNote('Couldn’t answer that just now. Please try again, or talk to us.');
                })
                .finally(() => setAsking(false));
            }}
            className="flex w-full max-w-xl items-center gap-2 rounded-full border border-line-strong bg-surface p-1.5 pl-5 shadow-sm focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/25"
          >
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={`Ask a doubt… ${placeholder}`}
              aria-label="Ask a doubt"
              maxLength={160}
              className="min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-ink-subtle focus:outline-none"
            />
            <button type="submit" disabled={asking} className={buttonVariants({ className: 'rounded-full' })}>
              {asking ? 'Solving…' : 'Ask'}
            </button>
          </form>
          <p className="-mt-3 pl-5 text-xs text-ink-subtle">
            {note ?? 'Answers are written by Google’s Gemini AI (3 a day). Don’t type personal details.'}
          </p>
          {solution && (
            <section aria-label="Solution" className="anim-rise -mt-1 w-full max-w-xl rounded-2xl border border-line bg-surface p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-primary-700">
                    {solution.subject} · {solution.title}
                  </p>
                  <p className="mt-0.5 truncate text-sm text-ink-subtle">“{solution.question}”</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSolution(undefined)}
                  aria-label="Close the solution"
                  className="flex-none rounded-md p-1 text-ink-subtle hover:bg-surface-muted hover:text-ink"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>
              <ol className="mt-3 flex flex-col gap-2 text-sm text-ink">
                {solution.steps.map((step, i) => (
                  <li key={i} className="flex gap-2.5">
                    <span className="flex h-5 w-5 flex-none items-center justify-center rounded-full bg-primary-50 text-[11px] font-semibold text-primary-700">
                      {i + 1}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-3 rounded-lg bg-success-soft px-3 py-2 text-sm font-semibold text-success">Answer: {solution.answer}</p>
              <p className="mt-2 text-xs text-ink-subtle">Written by Google’s Gemini AI, so check it. Your AlmaEd mentor goes through it properly in class.</p>
            </section>
          )}
          <div className="-mt-2 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-ink-subtle">Or watch a class:</span>
            {LESSONS.map((l) => (
              <button
                key={l.key}
                type="button"
                onClick={() => play(l)}
                aria-pressed={lesson.key === l.key}
                className={cn(
                  'rounded-full border px-3 py-1 font-medium transition-colors',
                  lesson.key === l.key ? 'border-primary-600 bg-primary-600 text-white' : 'border-line-strong bg-surface text-ink-muted hover:border-primary-300 hover:text-ink',
                )}
              >
                {l.chip}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a href="#contact" className={buttonVariants({ size: 'lg' })}>
              Talk to us
            </a>
            <a href="#how-we-teach" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
              See how we teach
            </a>
          </div>
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-muted">
            {['Live 1-on-1 classes', 'Weekly tests & mentoring', 'JEE · NEET · IIT · Ivy · School'].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <CheckIcon className="h-4 w-4 text-success" />
                {t}
              </li>
            ))}
          </ul>
        </div>

        {/* Stays near the top (and in view) however tall the left column gets, e.g. with a solution open. */}
        <div ref={callRef} className="relative mx-auto w-full max-w-xl lg:sticky lg:top-24 lg:mt-10">
          <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-gradient-to-br from-primary-100 via-accent-soft to-surface blur-2xl" />
          <VideoCall
            key={`${lesson.key}-${run}`}
            lesson={lesson}
            sound={sound}
            onSoundChange={setSound}
            voice={voice}
            onFinished={
              autoplay
                ? () => {
                    setLesson(LESSONS[(LESSONS.indexOf(lesson) + 1) % LESSONS.length]!);
                    setRun((r) => r + 1);
                  }
                : undefined
            }
          />
          <p className="mt-3 text-center text-xs text-ink-subtle">An illustrated example of a live AlmaEd class. Try the call buttons too.</p>
        </div>
      </div>
    </section>
  );
}
