'use client';
// AI general classes: one class, played by the lesson engine (src/lib/ai-classes/engine.ts). Almo
// says each beat (pre-rendered narration), the board draws its scene commands as each sentence
// starts (narration.json's times), and a beat with a check waits for the child's answer.
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Almo, type Mood } from '@/components/ai-classes/almo';
import { loadClip, playClip, speakDevice, unlockAudio, voiceLevel, type Playback } from '@/components/ai-classes/audio';
import { Whiteboard } from '@/components/ai-classes/whiteboard';
import { initial, MAX_TRIES, step, type Event, type State } from '@/lib/ai-classes/engine';
import { clipId, type LineId } from '@/lib/ai-classes/lesson';
import { applyScene, boardBefore, emptyBoard, type Board, type Lesson, type Narration } from '@/lib/ai-classes/scene';

type Said = 'ended' | 'stopped' | 'failed';

export function Classroom({ lesson, narration, startBeat }: { lesson: Lesson; narration: Narration; startBeat: number }) {
  const beats = lesson.beats;
  const [state, dispatch] = useReducer((s: State, e: Event) => step(s, e, beats), undefined, initial);
  const [board, setBoard] = useState<Board>(emptyBoard);
  const [mood, setMood] = useState<Mood>('idle');
  const [caption, setCaption] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [starting, setStarting] = useState(false);
  // What Almo is saying now, and the stage it belongs to: raising a hand aborts the stage.
  const playing = useRef<Playback | null>(null);
  const stage = useRef(new AbortController());
  const beat = beats[state.beat]!;

  const newStage = () => {
    stage.current.abort();
    playing.current?.stop(300);
    stage.current = new AbortController();
    return stage.current.signal;
  };

  // Says a pre-rendered clip (the device voice if it's missing); onSentence(i) as sentence i starts.
  const say = useCallback(
    async (id: string, signal: AbortSignal, onSentence?: (i: number) => void): Promise<Said> => {
      const clip = narration.clips[id];
      if (signal.aborted) return 'stopped';
      setCaption(clip?.text ?? '');
      setMood('talking');
      let p = clip ? await playClip(clip.src, signal) : null;
      if (signal.aborted) {
        p?.stop(0);
        return 'stopped';
      }
      if (!p) p = speakDevice(clip?.text ?? '');
      playing.current = p;
      let frame = 0;
      let last = -1;
      const times = clip?.sentences ?? [];
      const tick = () => {
        const t = p!.elapsed();
        let i = 0;
        while (i + 1 < times.length && t >= times[i + 1]!.start) i++;
        if (i !== last) {
          last = i;
          onSentence?.(i);
        }
        frame = requestAnimationFrame(tick);
      };
      tick();
      const result = await p.done;
      cancelAnimationFrame(frame);
      if (result !== 'stopped') onSentence?.(Math.max(times.length - 1, 0));
      // A cut-off line leaves the mood to whatever cut it off.
      if (!signal.aborted) setMood((m) => (m === 'talking' ? 'idle' : m));
      return result;
    },
    [narration],
  );
  const line = (id: LineId, signal: AbortSignal) => say(clipId.line(id), signal);

  // Each state's stage: what Almo says and draws.
  useEffect(() => {
    const signal = newStage();
    const run = async () => {
      switch (state.mode) {
        case 'TEACHING': {
          setRevealed(false);
          let b = boardBefore(beats, state.beat);
          const fired = new Set<number>();
          const fire = (upTo: number) => {
            beat.scene.forEach((c, i) => {
              const cue = beat.cues.find((x) => x.scene === i);
              if (!fired.has(i) && (cue ? cue.at <= upTo : true)) {
                fired.add(i);
                b = applyScene(b, c);
              }
            });
            setBoard(b);
          };
          fire(-1);
          // The next beat's clips download while this one plays.
          const next = beats[state.beat + 1];
          for (const id of [clipId.check(beat.id), next && clipId.beat(next.id)]) if (id && narration.clips[id]) void loadClip(narration.clips[id]!.src);
          const r = await say(clipId.beat(beat.id), signal, (i) => {
            fire(i);
            dispatch({ type: 'SENTENCE', index: i });
          });
          if (r === 'stopped') return;
          fire(Infinity);
          dispatch({ type: 'BEAT_END' });
          return;
        }
        case 'CHECKING':
          await say(clipId.check(beat.id), signal);
          return;
        case 'RESUMING':
          if ((await line('bridge', signal)) !== 'stopped') dispatch({ type: 'RESUMED' });
          return;
        case 'FINISHED':
          await line('done', signal);
          setMood('happy');
          return;
      }
    };
    void run();
    // Only a new state starts a new stage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.mode, state.beat]);

  useEffect(() => () => void newStage(), []); // eslint-disable-line react-hooks/exhaustive-deps

  async function start() {
    unlockAudio();
    setStarting(true);
    const signal = newStage();
    const first = narration.clips[clipId.beat(beats[state.mode === 'FINISHED' ? 0 : startBeat]!.id)];
    if (first) void loadClip(first.src);
    await line('welcome', signal);
    setStarting(false);
    if (!signal.aborted) dispatch({ type: 'START', beat: state.mode === 'FINISHED' ? 0 : startBeat });
  }

  async function answer(option: string) {
    if (state.mode !== 'CHECKING' || !beat.check) return;
    const signal = newStage();
    if (option === beat.check.answer) {
      setMood('happy');
      if ((await line('correct', signal)) !== 'stopped') dispatch({ type: 'CHECKED', correct: true });
    } else if (state.tries + 1 >= MAX_TRIES) {
      setRevealed(true);
      if ((await line('reveal', signal)) !== 'stopped') dispatch({ type: 'CHECKED', correct: false });
    } else {
      dispatch({ type: 'CHECKED', correct: false });
      await say(clipId.hint(beat.id), signal);
    }
  }

  const topic = lesson.topics.find((t) => t.id === beat.topic);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4 rounded-2xl bg-blue-50 p-3">
        <Almo mood={mood} level={voiceLevel} className="h-28 w-24 shrink-0 sm:h-32 sm:w-28" />
        <div className="min-h-[4rem] flex-1">
          <p className="text-xs font-medium uppercase tracking-wide text-blue-700">
            {state.mode === 'IDLE' ? lesson.title : `${topic?.title ?? ''} · ${state.beat + 1} of ${beats.length}`}
          </p>
          <p className="mt-1 text-lg leading-snug text-slate-800" aria-live="polite">
            {caption || 'Tap Start when you are ready.'}
          </p>
        </div>
      </div>

      <Whiteboard board={board} />

      {state.mode === 'CHECKING' && beat.check && (
        <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4">
          <p className="text-lg font-semibold text-slate-800">{beat.check.prompt}</p>
          {state.tries > 0 && !revealed && <p className="mt-1 text-slate-600">Hint: {beat.check.hint}</p>}
          <div className="mt-3 grid grid-cols-3 gap-3">
            {beat.check.options.map((o) => (
              <button
                key={o}
                onClick={() => answer(o)}
                className={`min-h-[56px] rounded-xl border-2 text-2xl font-bold ${revealed && o === beat.check!.answer ? 'border-green-600 bg-green-100' : 'border-slate-300 bg-white active:bg-slate-100'}`}
              >
                {o}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        {(state.mode === 'IDLE' || state.mode === 'FINISHED') && (
          <button onClick={start} disabled={starting} className="min-h-[56px] flex-1 rounded-xl bg-blue-600 px-6 text-xl font-semibold text-white disabled:opacity-60">
            {state.mode === 'FINISHED' ? 'Start again' : startBeat > 0 ? 'Continue the class' : 'Start the class'}
          </button>
        )}
      </div>
    </div>
  );
}
