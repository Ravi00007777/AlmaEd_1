'use client';

import { useEffect, useRef, useState } from 'react';
import { Patrick_Hand } from 'next/font/google';
import { cn } from '@/components/ui/cn';
import { StudentAvatar } from './characters';
import { Almo, type AlmoMood } from './almo';
import type { Lesson } from './lessons';
import { playClip, preloadClips, sayOnDevice, unlockAudio } from './device-voice';

/** A step's voice: a recorded clip, falling back to the device voice (always, without a clip). */
export type VoiceClip = { url?: string; text: string; who: 'mentor' | 'student' };

const handwriting = Patrick_Hand({ subsets: ['latin'], weight: '400', display: 'swap' });

// Unhurried, so a student can read along: per caption character, and the pause after a caption.
const TYPE_MS = 40;
const HOLD_MS = 2200;

/**
 * A cartoon 1-on-1 video call playing one scripted lesson: captions type out, the speaker's mouth
 * moves, the mentor writes on the whiteboard, the student lights up on the "aha". Remount it (key)
 * to restart. `onFinished` runs after the last step; without it the lesson loops.
 */
export function VideoCall({
  lesson,
  onFinished,
  sound = false,
  onSoundChange,
  voice,
  topics,
  onTopic,
  paused = false,
  initialStep = 0,
  onStep,
  studentName = 'Almo',
}: {
  lesson: Lesson;
  onFinished?: () => void;
  /** Voices on: each step waits for its clip as well as its caption. */
  sound?: boolean;
  onSoundChange?: (on: boolean) => void;
  /** Topic tabs inside the call: the current lesson is highlighted; picking one switches to it. */
  topics?: { key: string; label: string }[];
  onTopic?: (key: string) => void;
  /** A step's voice, or null for a silent step. */
  voice?: (step: number) => Promise<VoiceClip | null>;
  /** Holds the lesson (e.g. while a doubt is answered); resuming replays the current line. */
  paused?: boolean;
  /** Start from this line (e.g. back from a doubt), and hear which line is playing. */
  initialStep?: number;
  onStep?: (step: number) => void;
  /** The student's name on the picture-in-picture and in the captions. */
  studentName?: string;
}) {
  const [step, setStep] = useState(initialStep);
  const stepped = useRef(onStep);
  stepped.current = onStep;
  useEffect(() => stepped.current?.(step), [step]);
  const [speaking, setSpeaking] = useState(false);
  const stopVoice = useRef<() => void>(() => {});
  const [replay, setReplay] = useState(0); // turning sound on replays the current line, voiced
  const wasSound = useRef(sound);
  const soundRef = useRef(sound);
  soundRef.current = sound;
  const voiceRef = useRef(voice);
  voiceRef.current = voice;
  const [round, setRound] = useState(0); // each replay rewrites the board
  const [typed, setTyped] = useState(0);
  const [handUp, setHandUp] = useState(false);
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [ended, setEnded] = useState(false);
  const [seconds, setSeconds] = useState(12 * 60 + 4);
  const finished = useRef(onFinished);
  finished.current = onFinished;

  const current = lesson.steps[step]!;
  const doneTyping = typed >= current.text.length;

  // One step at a time: type the caption (and, with sound on, play its voice), hold, move on.
  // A step moves on only once its caption is fully typed AND its voice has finished: timers can
  // run slow (a busy or background tab), and nothing may be cut off.
  useEffect(() => {
    if (ended || paused) return;
    const text = lesson.steps[step]!.text;
    setTyped(0);
    let i = 0;
    let cancelled = false;
    let typedDone = false;
    let voiceDone = !(soundRef.current && voiceRef.current);
    let next: ReturnType<typeof setTimeout> | undefined;
    const advance = () => {
      if (cancelled || !typedDone || !voiceDone || next) return;
      next = setTimeout(() => {
        if (step < lesson.steps.length - 1) setStep(step + 1);
        else if (finished.current) finished.current();
        else {
          setRound((r) => r + 1);
          setStep(0);
        }
      }, voiceRef.current && soundRef.current ? 900 : HOLD_MS);
    };
    const typing = setInterval(() => {
      i += 1;
      setTyped(i);
      if (i < text.length) return;
      clearInterval(typing);
      typedDone = true;
      advance();
    }, TYPE_MS);
    if (!voiceDone) {
      const finish = () => {
        if (voiceDone) return;
        voiceDone = true;
        setSpeaking(false);
        advance();
      };
      // The recorded clip if there is one; if it can't play, or there is none, the device voice.
      // Both settle on their own (watchdogs in device-voice.ts), so the class never waits forever.
      const onDevice = (clip: VoiceClip) => {
        if (cancelled) return;
        const said = sayOnDevice(clip.text, clip.who);
        stopVoice.current = said.stop;
        said.done.then(finish);
      };
      voiceRef.current!(step)
        .then((clip) => {
          if (cancelled) return;
          if (!clip) return finish();
          setSpeaking(true);
          if (!clip.url) return onDevice(clip);
          const played = playClip(clip.url);
          stopVoice.current = played.stop;
          played.done.then((r) => (r === 'ok' ? finish() : onDevice(clip)));
        })
        .catch(finish);
    }
    return () => {
      cancelled = true;
      clearInterval(typing);
      clearTimeout(next);
      stopVoice.current();
      stopVoice.current = () => {};
      setSpeaking(false);
    };
  }, [step, lesson, ended, round, replay, paused]);

  // With sound on, download the whole lesson's clips straight away, so no line waits for one.
  useEffect(() => {
    if (!sound || !voice) return;
    Promise.all(lesson.steps.map((_, i) => voice(i))).then((clips) =>
      preloadClips(clips.flatMap((c) => (c?.url ? [c.url] : []))),
    );
  }, [sound, voice, lesson]);

  // Sound switched on: replay the current line, voiced. Switched off: stop the voice, move on.
  useEffect(() => {
    const switchedOn = sound && !wasSound.current;
    wasSound.current = sound;
    if (switchedOn) setReplay((r) => r + 1);
    else if (!sound) stopVoice.current();
  }, [sound]);

  useEffect(() => {
    const tick = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    if (!handUp) return;
    const t = setTimeout(() => setHandUp(false), 2500);
    return () => clearTimeout(t);
  }, [handUp]);

  useEffect(() => {
    if (!ended) return;
    const t = setTimeout(() => {
      setEnded(false);
      setRound((r) => r + 1);
      setStep(0);
    }, 2600);
    return () => clearTimeout(t);
  }, [ended]);

  const mentorTalking = current.who === 'mentor' && (!doneTyping || speaking);
  const studentTalking = current.who === 'student' && (!doneTyping || speaking);
  // Almo's face follows the lesson: asking (Hmm), the aha (Yay), otherwise a listening smile.
  // The teacher (the snow-leopard mascot) is proud on the student's aha, thinks while a question is
  // asked, and otherwise smiles; it waves a paw at the board while explaining what is on it.
  const teacherMood: AlmoMood =
    current.aha && doneTyping && !speaking
      ? 'yay'
      : current.who === 'student' && current.text.trim().endsWith('?')
        ? 'hmm'
        : 'hello';
  // The board holds about four lines; a longer lesson keeps its latest four.
  const board = lesson.steps.slice(0, step + 1).filter((s) => s.board).slice(-4);
  const clock = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

  return (
    <figure
      aria-label={`Animated example of a live AlmaEd class: ${lesson.subject}, ${lesson.title}`}
      className="w-full overflow-hidden rounded-2xl border border-line bg-surface shadow-xl"
    >
      {/* Call header */}
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-danger-soft px-2 py-0.5 font-semibold text-danger">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-danger" />
            LIVE
          </span>
          <span className="truncate font-medium text-ink">
            1-on-1 · {lesson.subject}: {lesson.title}
          </span>
        </div>
        <span className="flex-none font-mono tabular-nums text-ink-subtle">{clock}</span>
      </div>

      {topics && onTopic && (
        <div role="tablist" aria-label="Topics" className="flex gap-1 overflow-x-auto border-b border-line px-3 py-2">
          {topics.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={t.key === lesson.key}
              onClick={() => onTopic(t.key)}
              className={cn(
                'flex-none rounded-full px-3 py-1 text-xs font-medium transition-colors',
                t.key === lesson.key ? 'bg-primary-600 text-white' : 'text-ink-muted hover:bg-surface-muted hover:text-ink',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {/* Stage */}
      <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-primary-50 via-[#fdf2f7] to-accent-soft">
        <div className="absolute right-[4%] top-[5%] flex h-[54%] w-[58%] flex-col rounded-xl border-4 border-[#eadde4] bg-white px-3 py-2 shadow-sm">
          <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-subtle">{lesson.title}</p>
          <div className={cn(handwriting.className, 'mt-1 flex flex-col gap-0.5 leading-tight')}>
            {board.map((s, i) => (
              <span
                key={`${round}-${s.board}`}
                className={cn('anim-write w-max max-w-full text-[clamp(15px,2.4vw,24px)]', i === board.length - 1 && i > 0 ? 'text-primary-600' : 'text-ink')}
              >
                {s.board}
              </span>
            ))}
          </div>
        </div>

        {/* The teacher (the snow-leopard mascot) on the main picture */}
        <Almo
          view="full"
          mood={teacherMood}
          talking={mentorTalking}
          waving={current.who === 'mentor' && !!current.board}
          className="absolute bottom-0 left-[3%] w-[38%]"
        />
        <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-md bg-ink/70 px-2 py-1 text-[11px] font-medium text-white">
          {mentorTalking && <SoundBars />}
          Mentor
        </span>

        {/* Almo, the student, picture-in-picture: the viewer's side of the call (mute, camera, hand) */}
        <div
          className={cn(
            'absolute bottom-3 right-3 w-[30%] overflow-hidden rounded-xl border-2 border-white bg-[#fdf2f7] shadow-md',
            studentTalking && 'anim-pulse-ring',
          )}
        >
          {camOff ? (
            <div className="flex aspect-[6/5] items-center justify-center text-[11px] font-medium text-ink-subtle">Camera off</div>
          ) : (
            <StudentAvatar talking={studentTalking} handUp={handUp} className="block aspect-[6/5] w-full" />
          )}
          <span className="absolute bottom-1 left-1 inline-flex items-center gap-1 rounded bg-ink/70 px-1.5 py-0.5 text-[10px] font-medium text-white">
            {studentTalking && <SoundBars />}
            {studentName} {muted && '· muted'}
          </span>
        </div>

        {onSoundChange && !sound && !ended && (
          <button
            type="button"
            onClick={() => {
              unlockAudio(); // must happen inside the tap
              onSoundChange(true);
            }}
            className="anim-pop absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-ink/80 px-3 py-1.5 text-xs font-semibold text-white shadow hover:bg-ink"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 9v6h4l5 4V5L8 9H4Z" />
              <path d="M16.5 8.5a5 5 0 0 1 0 7" />
            </svg>
            Tap to hear the class
          </button>
        )}
        {handUp && (
          <span className="anim-pop absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-ink/80 px-3 py-1 text-xs font-medium text-white">
            ✋ {studentName} raised a hand
          </span>
        )}
        {ended && (
          <div className="anim-rise absolute inset-0 flex flex-col items-center justify-center gap-1 bg-white/90 text-center">
            <p className="text-2xl">⭐</p>
            <p className="font-semibold text-ink">Great class today!</p>
            <p className="text-sm text-ink-subtle">Homework is on your dashboard.</p>
          </div>
        )}
      </div>

      {/* Captions */}
      <figcaption className="min-h-[3.75rem] border-t border-line px-4 py-2.5 text-sm leading-snug">
        <span className={cn('mr-1.5 font-semibold', current.who === 'mentor' ? 'text-primary-700' : 'text-accent')}>
          {current.who === 'mentor' ? 'Mentor' : studentName}:
        </span>
        <span className="text-ink">{current.text.slice(0, typed)}</span>
        {!doneTyping && <span className="anim-caret ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 bg-ink" />}
      </figcaption>

      {/* Controls: they really toggle the cartoon */}
      <div className="flex items-center justify-center gap-3 border-t border-line bg-canvas px-4 py-2.5">
        {onSoundChange && (
          <CallButton
            label={sound ? 'Turn sound off' : 'Turn sound on'}
            active={sound}
            onClick={() => {
              if (!sound) unlockAudio(); // must happen inside the tap
              onSoundChange(!sound);
            }}
          >
            <path d="M4 9v6h4l5 4V5L8 9H4Z" />
            {sound ? <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /> : <path d="M17 9l5 6M22 9l-5 6" />}
          </CallButton>
        )}
        <CallButton label={muted ? 'Unmute' : 'Mute'} active={muted} onClick={() => setMuted((m) => !m)}>
          <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Zm-7 9a7 7 0 0 0 14 0M12 19v2" />
          {muted && <path d="M4 4l16 16" />}
        </CallButton>
        <CallButton label={camOff ? 'Turn camera on' : 'Turn camera off'} active={camOff} onClick={() => setCamOff((c) => !c)}>
          <path d="M15 10l5-3v10l-5-3M3 7h12v10H3z" />
          {camOff && <path d="M3 3l18 18" />}
        </CallButton>
        <CallButton label="Raise hand" active={handUp} onClick={() => setHandUp(true)}>
          <path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12m0-6.5V4a1.5 1.5 0 0 1 3 0v8m0-6.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-.5a6 6 0 0 1-5.2-3L3 15.5a1.5 1.5 0 0 1 2.4-1.8L8 16" />
        </CallButton>
        <button
          type="button"
          onClick={() => setEnded(true)}
          aria-label="End class"
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-danger px-4 text-xs font-semibold text-white transition-colors hover:bg-danger/90"
        >
          End
        </button>
      </div>
    </figure>
  );
}

function CallButton({ label, active, onClick, children }: { label: string; active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={cn(
        'inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors',
        active ? 'border-primary-600 bg-primary-600 text-white' : 'border-line-strong bg-surface text-ink-muted hover:bg-surface-muted',
      )}
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {children}
      </svg>
    </button>
  );
}

function SoundBars() {
  return (
    <span className="inline-flex h-2.5 items-end gap-[2px]" aria-hidden="true">
      {[0, 120, 240].map((d) => (
        <span key={d} className="anim-talk w-[2px] origin-bottom bg-accent-bright" style={{ height: '100%', animationDelay: `${d}ms` }} />
      ))}
    </span>
  );
}
