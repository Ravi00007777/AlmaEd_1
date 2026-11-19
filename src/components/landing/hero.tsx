'use client';

import { useCallback, useEffect, useState } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { CheckIcon } from '@/components/ui/icons';
import { VideoCall, type VoiceClip } from './video-call';
import { AskAlmo } from './almo-live';
import { preloadClips } from './device-voice';
import { LESSONS, voiceFile, type Lesson } from './lessons';

const SUBJECTS = ['JEE Physics', 'NEET Biology', 'Board Maths', 'JEE Chemistry', 'Ivy League essays'];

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
  const [lesson, setLesson] = useState<Lesson>(LESSONS[0]!);
  const [run, setRun] = useState(0);
  const [sound, setSound] = useState(false);

  // Sound on: download every lesson's recorded clips (about 50 KB a line) so each line, and each
  // next lesson in the loop, starts at once. A line not recorded yet uses the device voice.
  useEffect(() => {
    if (!sound) return;
    preloadClips(LESSONS.flatMap((l) => l.steps.map((s) => voiceFile(s))));
  }, [sound]);

  const voice = useCallback(
    (i: number): Promise<VoiceClip | null> => {
      const s = lesson.steps[i];
      return Promise.resolve(s ? { url: voiceFile(s), text: s.text, who: s.who } : null);
    },
    [lesson],
  );

  // The demo loops through the four lessons for ever; a picked topic jumps there and carries on.
  const goTo = (next: Lesson) => {
    setLesson(next);
    setRun((r) => r + 1);
  };

  return (
    <section className="relative overflow-hidden">
      <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,black_50%,transparent)]" />

      <div className="relative z-10 mx-auto grid max-w-6xl items-center gap-12 px-4 pb-24 pt-12 sm:px-6 lg:grid-cols-[1fr_1.05fr]">
        <div className="flex flex-col items-start gap-6">
          <span className="inline-flex items-center rounded-full bg-primary-50 px-3 py-1 text-xs font-medium text-primary-700">
            Taught by IITians &amp; Ivy League students
          </span>
          <h1 className="text-4xl font-medium leading-[1.1] tracking-[-0.03em] text-ink sm:text-[3.5rem]">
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
          <AskAlmo mood="hello" />
          <div className="flex flex-wrap items-center gap-3">
            <a href="/register" className={buttonVariants({ size: 'lg' })}>
              Try AI classes free for 7 days
            </a>
            <a href="#contact" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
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

        <div className="relative mx-auto w-full max-w-xl">
          <VideoCall
            key={`${lesson.key}-${run}`}
            lesson={lesson}
            topics={LESSONS.map((l) => ({ key: l.key, label: l.chip }))}
            onTopic={(key) => goTo(LESSONS.find((l) => l.key === key)!)}
            sound={sound}
            onSoundChange={setSound}
            voice={voice}
            onFinished={() => goTo(LESSONS[(LESSONS.indexOf(lesson) + 1) % LESSONS.length]!)}
          />
          <p className="mt-3 text-center text-xs text-ink-subtle">An illustrated example of a live AlmaEd class. Tap for sound, or pick a topic.</p>
        </div>
      </div>
    </section>
  );
}
