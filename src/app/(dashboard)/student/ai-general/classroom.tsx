'use client';
// AI general classes: one class, played by the lesson engine (src/lib/ai-classes/engine.ts). Almo
// says each beat (pre-rendered narration), the board draws its scene commands as each sentence
// starts (narration.json's times), a beat with a practice question waits while the child works it
// (hint ladder), and Raise hand stops Almo for a doubt: answered live, then back to the beat.
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Almo, type Mood } from '@/components/ai-classes/almo';
import { loadClip, playClip, speakDevice, unlockAudio, voiceLevel, type Playback } from '@/components/ai-classes/audio';
import { DoubtPanel } from '@/components/ai-classes/doubt-panel';
import { PracticePanel, practiceCall } from '@/components/ai-classes/practice-panel';
import { liveVoice, voice } from '@/components/ai-classes/speech';
import { Whiteboard } from '@/components/ai-classes/whiteboard';
import { CAMERA_BLOCKED, SelfView, useCamera } from '@/components/landing/camera';
import { FractionGames } from '@/components/landing/fraction-games';
import { unlockAudio as unlockGameAudio } from '@/components/landing/device-voice';
import { BREAK_ROUNDS, GAMES, GENERAL_TOPIC_GAMES, type GameId } from '@/lib/fraction-games';
import { saveGameRound } from '../ai-class/actions';
import type { DoubtEvent } from '@/lib/ai-classes/doubt';
import { initial, step, type Event, type State } from '@/lib/ai-classes/engine';
import { clipId, type LineId } from '@/lib/ai-classes/lesson';
import type { Feedback, PracticeView } from '@/lib/ai-classes/practice';
import { applyScene, boardBefore, emptyBoard, type Board, type Lesson, type Narration, type SceneCommand } from '@/lib/ai-classes/scene';

type Said = 'ended' | 'stopped' | 'failed';
type ServerEvent = DoubtEvent | { type: 'limit'; reason: 'slow' | 'daily' } | { type: 'ladder'; view: PracticeView; feedback: Feedback | null };

const LIMIT = {
  slow: 'Wait a moment, then ask me again.',
  daily: 'That is all the doubts for today. Ask your teacher, or come back tomorrow!',
};

const post = (url: string, body: object) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true }).catch(() => null);

export function Classroom({ lesson, narration, startBeat }: { lesson: Lesson; narration: Narration; startBeat: number }) {
  const beats = lesson.beats;
  const [state, dispatch] = useReducer((s: State, e: Event) => step(s, e, beats), undefined, initial);
  const [board, setBoard] = useState<Board>(emptyBoard);
  const [mood, setMood] = useState<Mood>('idle');
  const [caption, setCaption] = useState('');
  const [starting, setStarting] = useState(false);
  const [practice, setPractice] = useState<PracticeView | null>(null);
  const [asked, setAsked] = useState('');
  // What Almo is saying now, and the stage it belongs to: raising a hand aborts the stage.
  const playing = useRef<Playback | null>(null);
  const live = useRef<ReturnType<typeof liveVoice> | null>(null);
  const stage = useRef(new AbortController());
  const session = useRef<string | null>(null);
  const recent = useRef<{ question: string; answer: string }[]>([]);
  const beat = beats[state.beat]!;
  // A game after each topic (GENERAL_TOPIC_GAMES), once a class: it holds the class where the next
  // topic (or the class's end) begins, and the class carries on from there when it is played.
  const [game, setGame] = useState<{ topic: string; id: GameId } | null>(null);
  const playedTopics = useRef(new Set<string>());
  const lastTaught = useRef(-1); // the last beat taught through to its end (a game only follows one)
  const gameFor = (topic: string | undefined) => {
    const id = topic && GENERAL_TOPIC_GAMES[topic];
    if (!id || playedTopics.current.has(topic)) return null;
    playedTopics.current.add(topic);
    return { topic, id };
  };

  const newStage = () => {
    stage.current.abort();
    playing.current?.stop(300);
    live.current?.stop();
    live.current = null;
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
  const sayNow = (id: string) => say(id, stage.current.signal);

  const progress = (beatId: string, check?: { beatId: string; correct: boolean }) =>
    session.current && post('/api/ai-class/session', { action: 'progress', sessionId: session.current, lessonId: lesson.id, beatId, check });

  // A doubt: streamed from the server, each sentence spoken as it arrives (Kokoro on the tablet).
  const answer = async (question: string, signal: AbortSignal) => {
    setMood('thinking');
    setCaption('');
    const res = await fetch('/api/ai-class/doubt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lessonId: lesson.id, beatId: beat.id, sessionId: session.current, question, recentTurns: recent.current.slice(-4), attemptId: state.saved?.mode === 'CHECKING' && practice && !practice.solved && !practice.revealed ? practice.attemptId : undefined }),
      signal,
    }).catch(() => null);
    const v = liveVoice();
    live.current = v;
    const spoken: Promise<void>[] = [];
    const speak = (text: string) => {
      setCaption((c) => (c ? `${c} ${text}` : text));
      setMood('talking');
      spoken.push(v.say(text));
    };
    let again = false;
    let said = '';
    if (!res?.ok || !res.body) again = true;
    else {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { done, value } = await reader.read().catch(() => ({ done: true, value: undefined }));
        if (done || signal.aborted) break;
        buffer += decoder.decode(value, { stream: true });
        let nl: number;
        while ((nl = buffer.indexOf('\n')) >= 0) {
          const e = JSON.parse(buffer.slice(0, nl)) as ServerEvent;
          buffer = buffer.slice(nl + 1);
          if (e.type === 'scene') setBoard((b) => e.scene.reduce(applyScene, b));
          if (e.type === 'sentence' || e.type === 'redirect') speak(e.text);
          if (e.type === 'limit') speak(LIMIT[e.reason]);
          if (e.type === 'fallback') again = true;
          if (e.type === 'done') said = e.answer;
          if (e.type === 'ladder') {
            // Practice help: a guess was marked, or one more hint: shown on the practice card.
            setPractice(e.view);
            const hint = e.view.hints.at(-1);
            if (e.feedback?.correct) spoken.push(say(clipId.line('correct'), signal).then(() => {}));
            else if (e.feedback?.misconception) spoken.push(say(e.feedback.misconception.clip, signal).then(() => {}));
            else if (hint) {
              if (hint.scene) setBoard((b) => (hint.scene as SceneCommand[]).reduce(applyScene, b));
              spoken.push(say(hint.clip, signal).then(() => {}));
            }
          }
        }
      }
    }
    await Promise.all(spoken);
    if (said) recent.current = [...recent.current, { question, answer: said }].slice(-4);
    // The answer failed a check (or couldn't be had): the beat is explained again instead.
    if (again && !signal.aborted) await line('again', signal);
  };

  // Each state's stage: what Almo says and draws.
  useEffect(() => {
    const signal = newStage();
    const run = async () => {
      switch (state.mode) {
        case 'TEACHING': {
          if (game) return; // a game is on: the topic starts when it is played
          // The first beat of a new topic, reached by finishing the last one: its game comes first.
          const before = beats[state.beat - 1]?.topic;
          if (lastTaught.current === state.beat - 1 && before !== beat.topic) {
            const g = gameFor(before);
            if (g) return setGame(g);
          }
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
          for (const id of [beat.practice && clipId.question(beat.practice), next && clipId.beat(next.id)]) if (id && narration.clips[id]) void loadClip(narration.clips[id]!.src);
          const r = await say(clipId.beat(beat.id), signal, (i) => {
            fire(i);
            dispatch({ type: 'SENTENCE', index: i });
          });
          if (r === 'stopped') return;
          fire(Infinity);
          lastTaught.current = state.beat;
          progress(beat.id);
          dispatch({ type: 'BEAT_END' });
          return;
        }
        case 'CHECKING': {
          // The beat's practice question (kept if the child raised a hand in the middle of it).
          let v = practice && practice.questionId === beat.practice ? practice : null;
          if (!v) {
            v = (await practiceCall({ action: 'start', lessonId: lesson.id, questionId: beat.practice }))?.view ?? null;
            if (signal.aborted) return;
            if (!v) return dispatch({ type: 'CHECK_DONE' }); // offline: carry on with the lesson
            setPractice(v);
            await line('tryFirst', signal);
          }
          await say(v.promptClip, signal);
          return;
        }
        case 'LISTENING':
          await line('listening', signal);
          return;
        case 'ANSWERING':
          await answer(state.question!, signal);
          if (!signal.aborted) dispatch({ type: 'ANSWERED' });
          return;
        case 'RESUMING':
          if ((await line('bridge', signal)) !== 'stopped') dispatch({ type: 'RESUMED' });
          return;
        case 'FINISHED': {
          if (game) return;
          // The last topic's game, then the goodbye.
          const g = gameFor(beats[beats.length - 1]?.topic);
          if (g) return setGame(g);
          await line('done', signal);
          setMood('happy');
          if (session.current) post('/api/ai-class/session', { action: 'end', sessionId: session.current });
          session.current = null; // ended: leaving later must not move its end time
          return;
        }
      }
    };
    void run();
    // Only a new state starts a new stage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.mode, state.beat, game === null]);

  // The session ends when the child leaves: closing the tab doesn't unmount, so pagehide too (the
  // request is keepalive, so it is still sent).
  useEffect(() => {
    const end = () => {
      if (session.current) post('/api/ai-class/session', { action: 'end', sessionId: session.current });
      session.current = null;
    };
    window.addEventListener('pagehide', end);
    return () => {
      window.removeEventListener('pagehide', end);
      newStage();
      end();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function start() {
    unlockAudio();
    unlockGameAudio(); // the games speak through the class's other player
    if (state.mode === 'FINISHED') playedTopics.current = new Set();
    lastTaught.current = -1;
    startCamera();
    setStarting(true);
    const signal = newStage();
    const from = state.mode === 'FINISHED' ? 0 : startBeat;
    const first = narration.clips[clipId.beat(beats[from]!.id)];
    if (first) void loadClip(first.src);
    const [s] = await Promise.all([post('/api/ai-class/session', { action: 'start', lessonId: lesson.id }).then((r) => (r?.ok ? r.json() : null)), line('welcome', signal)]);
    session.current = s?.sessionId ?? null;
    setStarting(false);
    // Almo's live voice loads in the background, ready for the first doubt.
    voice.get();
    if (!signal.aborted) dispatch({ type: 'START', beat: from });
  }

  const { camera, blocked: cameraBlocked, start: startCamera, toggle: toggleCamera } = useCamera();

  const raiseHand = () => {
    unlockAudio();
    dispatch({ type: 'RAISE_HAND' });
  };

  const topic = lesson.topics.find((t) => t.id === beat.topic);
  const teaching = state.mode === 'TEACHING' || state.mode === 'CHECKING';

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4 rounded-2xl bg-blue-50 p-3">
        <Almo mood={mood} level={voiceLevel} className="h-28 w-24 shrink-0 sm:h-32 sm:w-28" />
        <div className="min-h-[4rem] flex-1">
          <p className="text-xs font-medium uppercase tracking-wide text-blue-700">
            {state.mode === 'IDLE' ? lesson.title : `${topic?.title ?? ''} · ${state.beat + 1} of ${beats.length}`}
          </p>
          <p className="mt-1 text-lg leading-snug text-slate-800" aria-live="polite">
            {state.mode === 'ANSWERING' && !caption ? 'Hmm, let me think…' : caption || 'Tap Start when you are ready.'}
          </p>
        </div>
        {/* The student's own camera, like a video class: only on this device, never uploaded. */}
        <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-xl border-2 border-white bg-white shadow sm:h-32 sm:w-36">
          {camera ? (
            <SelfView stream={camera} className="h-full w-full object-cover" />
          ) : (
            <button onClick={startCamera} className="flex h-full w-full items-center justify-center p-2 text-center text-sm font-semibold text-blue-700">
              Turn on your camera
            </button>
          )}
          {camera && (
            <button onClick={toggleCamera} aria-label="Turn camera off" className="absolute bottom-1 right-1 rounded bg-slate-900/70 px-1.5 py-0.5 text-xs text-white">
              Camera off
            </button>
          )}
        </div>
      </div>
      {cameraBlocked && <p className="text-sm text-red-700">{CAMERA_BLOCKED}</p>}

      {asked && (state.mode === 'ANSWERING' || state.mode === 'RESUMING') && (
        <p className="self-end rounded-2xl rounded-br-sm bg-slate-800 px-4 py-2 text-white">You asked: {asked}</p>
      )}

      {game ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-amber-700">Game time: let us play with {lesson.topics.find((t) => t.id === game.topic)?.title.toLowerCase() ?? 'fractions'}!</p>
          <FractionGames
            key={game.topic}
            only={game.id}
            maxRounds={BREAK_ROUNDS}
            opening={GAMES.find((g) => g.id === game.id)?.intro}
            sound
            studentName=""
            onRound={(r) => void saveGameRound(r.game, r.round, r.tries)}
            onDone={() => setGame(null)}
          />
        </div>
      ) : (
        <Whiteboard board={board} />
      )}

      {state.mode === 'CHECKING' && practice && (
        <PracticePanel
          view={practice}
          onView={setPractice}
          say={sayNow}
          onScene={(scene) => setBoard((b) => scene.reduce(applyScene, b))}
          onDone={(v) => {
            progress(beat.id, { beatId: beat.id, correct: v.solved });
            setPractice(null);
            dispatch({ type: 'CHECK_DONE' });
          }}
        />
      )}

      {state.mode === 'LISTENING' && (
        <DoubtPanel
          onAsk={(q) => {
            setAsked(q);
            dispatch({ type: 'ASK', question: q });
          }}
          onCancel={() => dispatch({ type: 'CANCEL' })}
        />
      )}

      <div className="flex flex-wrap gap-3">
        {(state.mode === 'IDLE' || state.mode === 'FINISHED') && (
          <button onClick={start} disabled={starting} className="min-h-[56px] flex-1 rounded-xl bg-blue-600 px-6 text-xl font-semibold text-white disabled:opacity-60">
            {state.mode === 'FINISHED' ? 'Start again' : startBeat > 0 ? 'Continue the class' : 'Start the class'}
          </button>
        )}
        {teaching && !game && (
          <button onClick={raiseHand} className="min-h-[56px] flex-1 rounded-xl border-2 border-blue-600 bg-white px-6 text-xl font-semibold text-blue-700">
            ✋ Raise hand
          </button>
        )}
      </div>
    </div>
  );
}
