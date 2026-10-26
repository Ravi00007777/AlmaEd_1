'use client';

import { useEffect, useRef, useState } from 'react';
import { Patrick_Hand } from 'next/font/google';
import { cn } from '@/components/ui/cn';
import { StudentAvatar } from './characters';
import { Almo, type AlmoMood } from './almo';
import { PRAISE, voiceFile, type Lesson, type Pic } from './lessons';
import { clipProgress, playClip, preloadClips, sayOnDevice, unlockAudio } from './device-voice';
import { canListen, listenOnce } from './listen';
import { matchSpoken } from '@/lib/spoken-answer';
import { SelfView } from './camera';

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
  holdBefore,
  initialStep = 0,
  onStep,
  studentName = 'Almo',
  interactive = false,
  onRaiseHand,
  listening: micOpen = false,
  onMuteChange,
  camera,
  onCamera,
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
  /** Checked as a line is about to start (after onStep): true holds it there, as if paused, until the next render. */
  holdBefore?: (step: number) => boolean;
  /** Start from this line (e.g. back from a doubt), and hear which line is playing. */
  initialStep?: number;
  onStep?: (step: number) => void;
  /** The student's name on the picture-in-picture and in the captions. */
  studentName?: string;
  /** Quiz steps wait for the student's answer (tapped or said); otherwise the answer just lights up. */
  interactive?: boolean;
  /** Raise hand asks a doubt (e.g. opens the mic) instead of just showing the hand. */
  onRaiseHand?: () => void;
  /** The student's mic is open for a doubt: shown on the call. */
  listening?: boolean;
  /** The Mute button really turns the student's mic off (e.g. stops hands-free doubts). */
  onMuteChange?: (muted: boolean) => void;
  /** The student's live camera in the picture-in-picture (seen only on this device, never sent). */
  camera?: MediaStream | null;
  /** The camera button turns the real camera on or off (the parent keeps it across remounts). */
  onCamera?: () => void;
}) {
  const [step, setStep] = useState(initialStep);
  const stepped = useRef(onStep);
  stepped.current = onStep;
  useEffect(() => {
    stepped.current?.(step); // braces: an effect may only return a cleanup function
  }, [step]);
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
  const moveOn = useRef(() => {});
  moveOn.current = () => {
    if (step < lesson.steps.length - 1) setStep(step + 1);
    else if (finished.current) finished.current();
    else {
      setRound((r) => r + 1);
      setStep(0);
    }
  };
  // The quiz on this step: wrong picks, solved, the teacher's hint or praise, and the mic.
  const [wrong, setWrong] = useState<number[]>([]);
  const [solved, setSolved] = useState(false);
  const [reply, setReply] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [mic, setMic] = useState(false);
  useEffect(() => {
    setMic(canListen());
  }, []);
  const stopListening = useRef(() => {});
  const cancelQuiz = useRef(() => {}); // a step change cancels a pending praise's move on
  const praised = useRef(0);

  const current = lesson.steps[step]!;
  const doneTyping = typed >= current.text.length;
  const quiz = current.quiz;
  const waitsForAnswer = !!quiz && interactive && !solved;

  // One step at a time: type the caption (and, with sound on, play its voice), hold, move on.
  // A step moves on only once its caption is fully typed AND its voice has finished: timers can
  // run slow (a busy or background tab), and nothing may be cut off.
  const hold = useRef(holdBefore);
  hold.current = holdBefore;
  useEffect(() => {
    if (ended || paused || hold.current?.(step)) return;
    const text = lesson.steps[step]!.text;
    const waits = interactive && !!lesson.steps[step]!.quiz; // moves on from pick() instead
    setTyped(0);
    setWrong([]);
    setSolved(false);
    setReply(null);
    let i = 0;
    let cancelled = false;
    let typedDone = false;
    let voiceDone = !(soundRef.current && voiceRef.current);
    let next: ReturnType<typeof setTimeout> | undefined;
    const advance = () => {
      if (cancelled || !typedDone || !voiceDone || next || waits) return;
      next = setTimeout(() => moveOn.current(), voiceRef.current && soundRef.current ? 900 : HOLD_MS);
    };
    // The caption keeps pace with the voice: while a recorded line plays it shows as much of the text
    // as has been said (clipProgress), waits while the line loads, and shows the rest when the voice
    // ends. Without sound, or with the device voice, it types at TYPE_MS a letter.
    const expectVoice = !voiceDone;
    let clipUrl: string | null = null;
    let onDeviceVoice = false;
    const typing = setInterval(() => {
      if (expectVoice && voiceDone) i = text.length;
      else if (clipUrl) {
        const p = clipProgress(clipUrl);
        if (p === null) return;
        i = Math.max(i, Math.ceil(p * text.length));
      } else if (!expectVoice || onDeviceVoice) i += 1;
      else return;
      i = Math.min(i, text.length);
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
        clipUrl = null;
        onDeviceVoice = true;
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
          clipUrl = clip.url;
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
      stopListening.current();
      cancelQuiz.current();
      setSpeaking(false);
    };
  }, [step, lesson, ended, round, replay, paused, interactive]);

  // The teacher says a hint or praise: its recorded clip, else the device voice; shown either way.
  const say = (text: string): Promise<unknown> => {
    stopVoice.current();
    setReply(text);
    if (!sound) return new Promise((r) => setTimeout(r, 1600));
    setSpeaking(true);
    const played = playClip(voiceFile({ who: 'mentor', text }, lesson.clips));
    stopVoice.current = played.stop;
    return played.done
      .then((r) => {
        if (r === 'ok') return;
        const said = sayOnDevice(text, 'mentor');
        stopVoice.current = said.stop;
        return said.done;
      })
      .finally(() => setSpeaking(false));
  };

  const pick = (i: number) => {
    if (!waitsForAnswer || !doneTyping || wrong.includes(i)) return;
    if (i !== quiz.answer) {
      setWrong((w) => [...w, i]);
      say(quiz.hint);
      return;
    }
    setSolved(true);
    let live = true;
    cancelQuiz.current = () => (live = false);
    const praise = lesson.praise ?? PRAISE;
    say(praise[praised.current++ % praise.length]!).then(() => live && moveOn.current());
  };

  const sayAnswer = () => {
    if (!quiz || listening) return;
    stopVoice.current();
    setListening(true);
    setReply(null);
    const l = listenOnce();
    stopListening.current = l.stop;
    l.heard.then((heard) => {
      setListening(false);
      const i = matchSpoken(heard, quiz.options);
      if (i !== null) pick(i);
      else setReply(heard[0] ? `I heard “${heard[0]}”. Say it again, or tap your answer.` : 'I didn’t hear you. Say it again, or tap your answer.');
    });
  };

  // With sound on, download the whole lesson's clips straight away, so no line waits for one. Each
  // as soon as its address is known (a line may wait for something before it, e.g. an opener).
  useEffect(() => {
    if (!sound || !voice) return;
    lesson.steps.forEach((_, i) => voice(i).then((c) => c?.url && preloadClips([c.url])));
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
    (current.aha && doneTyping && !speaking) || (quiz && solved)
      ? 'yay'
      : quiz && wrong.length
        ? 'hmm'
      : current.who === 'student' && current.text.trim().endsWith('?')
        ? 'hmm'
        : 'hello';
  // Where the teacher looks: at the board (top right) while explaining what is written on it, at the
  // student's picture (bottom right) while they talk or answer a quiz, otherwise at the viewer.
  const teacherLook =
    current.who === 'mentor' && current.board && mentorTalking ? { x: 1, y: -0.7 } : studentTalking || (quiz && !solved) ? { x: 1, y: 0.6 } : undefined;
  // The board holds about four lines (three under a picture); a longer lesson keeps its latest.
  // Pictures belong to the latest board line.
  const pics = lesson.steps.slice(0, step + 1).filter((s) => s.board).at(-1)?.pics;
  const board = lesson.steps.slice(0, step + 1).filter((s) => s.board).slice(pics ? -3 : -4);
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
          {pics && (
            <div key={`${round}-${step}-pics`} className="anim-write mt-auto flex items-end justify-end gap-2" aria-hidden="true">
              {pics.map((p, i) => (
                <Picture key={i} pic={p} />
              ))}
            </div>
          )}
        </div>

        {/* The teacher (the snow-leopard mascot) on the main picture */}
        <Almo
          view="full"
          mood={teacherMood}
          talking={mentorTalking}
          waving={current.who === 'mentor' && !!current.board}
          look={teacherLook}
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
          {camera ? (
            <SelfView stream={camera} />
          ) : onCamera ? (
            <button type="button" onClick={onCamera} className="flex aspect-[6/5] w-full items-center justify-center pb-5 text-[11px] font-semibold text-primary-700 hover:bg-white/60">
              Turn on your camera
            </button>
          ) : camOff ? (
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
        {micOpen && (
          <span className="anim-pop absolute left-1/2 top-3 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-danger px-3 py-1 text-xs font-semibold text-white">
            <MicIcon /> Listening… ask your doubt
          </span>
        )}
        {handUp && !micOpen && (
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
        {quiz && doneTyping && (
          <span className="mt-2 flex flex-wrap items-center gap-2">
            {quiz.options.map((o, i) => {
              const right = i === quiz.answer && (solved || !interactive) && !speaking;
              return (
                <button
                  key={o}
                  type="button"
                  disabled={!waitsForAnswer || wrong.includes(i)}
                  onClick={() => pick(i)}
                  className={cn(
                    'min-w-[3.5rem] rounded-lg border-2 px-3 py-1.5 font-semibold transition-colors',
                    right
                      ? 'border-success bg-success-soft text-success'
                      : wrong.includes(i)
                        ? 'border-line text-ink-subtle line-through'
                        : 'border-primary-600 text-primary-700 enabled:hover:bg-primary-50',
                  )}
                >
                  {o}
                </button>
              );
            })}
            {waitsForAnswer && mic && (
              <button
                type="button"
                onClick={sayAnswer}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold',
                  listening ? 'anim-pulse-ring border-danger bg-danger-soft text-danger' : 'border-line-strong text-ink-muted hover:bg-surface-muted',
                )}
              >
                <MicIcon />
                {listening ? 'Listening…' : 'Say it'}
              </button>
            )}
          </span>
        )}
        {quiz && reply && (
          <span className="mt-1.5 block">
            <span className="mr-1.5 font-semibold text-primary-700">Mentor:</span>
            <span className="text-ink">{reply}</span>
          </span>
        )}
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
        <CallButton
          label={muted ? 'Unmute' : 'Mute'}
          active={muted}
          onClick={() => {
            setMuted(!muted);
            onMuteChange?.(!muted);
          }}
        >
          <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Zm-7 9a7 7 0 0 0 14 0M12 19v2" />
          {muted && <path d="M4 4l16 16" />}
        </CallButton>
        <CallButton
          label={(onCamera ? !camera : camOff) ? 'Turn camera on' : 'Turn camera off'}
          active={onCamera ? !camera : camOff}
          onClick={onCamera ?? (() => setCamOff((c) => !c))}
        >
          <path d="M15 10l5-3v10l-5-3M3 7h12v10H3z" />
          {(onCamera ? !camera : camOff) && <path d="M3 3l18 18" />}
        </CallButton>
        <CallButton
          label={onRaiseHand ? 'Raise hand and ask a doubt' : 'Raise hand'}
          active={handUp || micOpen}
          onClick={() => {
            setHandUp(true);
            onRaiseHand?.();
          }}
        >
          <path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12m0-6.5V4a1.5 1.5 0 0 1 3 0v8m0-6.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-.5a6 6 0 0 1-5.2-3L3 15.5a1.5 1.5 0 0 1 2.4-1.8L8 16" />
        </CallButton>
        <button
          type="button"
          // A call with somewhere to go after it (onFinished: e.g. a doubt's answer back to the lesson) ends
          // there; the home page's demo shows "Great class today!" and plays again.
          onClick={() => (finished.current ? finished.current() : setEnded(true))}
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

export function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Zm-7 9a7 7 0 0 0 14 0M12 19v2" />
    </svg>
  );
}

// Board pictures: pizzas (slices coloured), or sweets in equal groups (groups coloured).
export function Picture({ pic }: { pic: Pic }) {
  if (pic.kind === 'bar') return <Bars pic={pic} />;
  if (pic.kind === 'line') return <NumberLine pic={pic} />;
  if (pic.sweets) {
    const each = pic.sweets / pic.parts;
    return (
      <span className="flex gap-1">
        {Array.from({ length: pic.parts }, (_, g) => (
          <span key={g} className={cn('grid grid-cols-2 gap-0.5 rounded-md border-2 p-1', g < pic.shaded ? 'border-accent bg-accent-soft' : 'border-line')}>
            {Array.from({ length: each }, (_, i) => (
              <span key={i} className={cn('h-[clamp(6px,1.2vw,10px)] w-[clamp(6px,1.2vw,10px)] rounded-full', g < pic.shaded ? 'bg-accent' : 'bg-line-strong')} />
            ))}
          </span>
        ))}
      </span>
    );
  }
  const pizzas = Math.max(1, Math.ceil(pic.shaded / pic.parts));
  return (
    <span className="flex gap-1">
      {Array.from({ length: pizzas }, (_, p) => (
        <svg key={p} viewBox="-50 -50 100 100" className="h-[clamp(36px,8vw,64px)] w-[clamp(36px,8vw,64px)]">
          {Array.from({ length: pic.parts }, (_, i) => {
            const k = p * pic.parts + i;
            const on = k < pic.shaded;
            // Slices pop in one after another, then the taken ones colour in, in turn.
            const draw = {
              transformOrigin: '0 0',
              animation: `pic-pop 0.3s ease-out ${(k * 0.07).toFixed(2)}s both${on ? `, pic-fill-pie 0.3s ease-out ${(0.4 + pizzas * pic.parts * 0.07 + k * 0.18).toFixed(2)}s both` : ''}`,
            };
            if (pic.parts === 1) return <circle key={i} r="46" fill={on ? '#f59e0b' : '#fef3c7'} stroke="#b45309" strokeWidth="3" style={draw} />;
            const a = (n: number) => (n / pic.parts) * 2 * Math.PI - Math.PI / 2;
            const [x1, y1, x2, y2] = [46 * Math.cos(a(i)), 46 * Math.sin(a(i)), 46 * Math.cos(a(i + 1)), 46 * Math.sin(a(i + 1))];
            return (
              <path
                key={i}
                d={`M0 0L${x1.toFixed(2)} ${y1.toFixed(2)}A46 46 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}Z`}
                fill={on ? '#f59e0b' : '#fef3c7'}
                stroke="#b45309"
                strokeWidth="3"
                strokeLinejoin="round"
                style={draw}
              />
            );
          })}
        </svg>
      ))}
    </span>
  );
}

// A chocolate, grid or fraction-kit strip: `parts` equal boxes, `shaded` coloured (more spill onto
// another bar).
function Bars({ pic }: { pic: Pic }) {
  const bars = Math.max(1, Math.ceil(pic.shaded / pic.parts));
  return (
    <span className="flex flex-col gap-1">
      {Array.from({ length: bars }, (_, b) => (
        <span key={b} className="flex h-[clamp(14px,2.6vw,22px)] w-[clamp(84px,18vw,150px)] overflow-hidden rounded-sm border-2 border-[#7c4a1e]">
          {Array.from({ length: pic.parts }, (_, i) => (
            <span
              key={i}
              className={cn('flex-1 border-[#7c4a1e]', i > 0 && 'border-l-2', b * pic.parts + i < pic.shaded ? 'bg-[#a0622d]' : 'bg-[#f3e3cf]')}
              // The coloured boxes fill one after another, left to right.
              style={b * pic.parts + i < pic.shaded ? { animation: `pic-fill-box 0.25s ease-out ${(0.3 + (b * pic.parts + i) * 0.15).toFixed(2)}s both` } : undefined}
            />
          ))}
        </span>
      ))}
    </span>
  );
}

// A number line from 0 with a tick at every 1/`parts`, whole numbers labelled, and `shaded` jumps.
function NumberLine({ pic }: { pic: Pic }) {
  const wholes = Math.max(1, Math.ceil(pic.shaded / pic.parts));
  const ticks = wholes * pic.parts;
  const x = (i: number) => 6 + (i / ticks) * 188;
  return (
    <svg viewBox="0 0 200 48" className="h-[clamp(36px,7vw,56px)] w-[clamp(150px,30vw,240px)]">
      <line x1="4" y1="34" x2="196" y2="34" stroke="currentColor" strokeWidth="1.5" />
      {Array.from({ length: pic.shaded }, (_, i) => (
        <path
          key={`j${i}`}
          d={`M${x(i).toFixed(1)} 32 Q${((x(i) + x(i + 1)) / 2).toFixed(1)} ${pic.parts > 6 ? 22 : 14} ${x(i + 1).toFixed(1)} 32`}
          fill="none"
          stroke="#f59e0b"
          strokeWidth="1.8"
          pathLength={1}
          strokeDasharray="1"
          // Each jump draws after the one before it.
          style={{ animation: `pic-draw 0.3s ease-in-out ${(0.3 + i * 0.3).toFixed(2)}s both` }}
        />
      ))}
      {Array.from({ length: ticks + 1 }, (_, i) => (
        <g key={i}>
          <line x1={x(i)} y1={i % pic.parts ? 31 : 28} x2={x(i)} y2={i % pic.parts ? 37 : 40} stroke="currentColor" strokeWidth={i % pic.parts ? 1 : 1.5} />
          {i % pic.parts === 0 && (
            <text x={x(i)} y="47" fontSize="8" textAnchor="middle" fill="currentColor">
              {i / pic.parts}
            </text>
          )}
        </g>
      ))}
      {/* The dot starts at 0 and hops along with the jumps. */}
      <circle
        cx={x(0)}
        cy="34"
        r="3"
        fill="#b45309"
        style={{ ['--hop' as string]: `${(x(pic.shaded) - x(0)).toFixed(1)}px`, animation: `pic-hop ${(pic.shaded * 0.3).toFixed(2)}s steps(${pic.shaded}, end) 0.6s both` }}
      />
    </svg>
  );
}
