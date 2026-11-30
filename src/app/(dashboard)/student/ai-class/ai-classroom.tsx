'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Almo } from '@/components/landing/almo';
import { MicIcon, VideoCall, type VoiceClip } from '@/components/landing/video-call';
import { CAMERA_BLOCKED, useCamera } from '@/components/landing/camera';
import { ClassNotebook } from '@/components/landing/notebook';
import { FractionGames } from '@/components/landing/fraction-games';
import { saveCheck, saveGameRound } from './actions';
import { FractionCheck } from '@/components/landing/fraction-check';
import type { CheckKind } from '@/lib/fraction-check';
import { storyFor, type StoryVideo } from '@/lib/story-videos';
import { BREAK_ROUNDS, EXAMPLE_GAMES, exampleIntro, gameText, FINAL_GAME, GAMES, GAME_BREAKS, gameForDoubt, type GameId, type Round } from '@/lib/fraction-games';
import { canListen, listenOnce, micBlocked } from '@/components/landing/listen';
import { playClip, preloadClips, sayOnDevice, setVoiceLanguage, unlockAudio } from '@/components/landing/device-voice';
import { CLASS_VOICE, FRACTIONS_CLASS, voiceFile, type Lesson } from '@/components/landing/lessons';
import { LANGS, classTalk, fractionsClass, type Lang } from '@/components/landing/lessons-i18n';
import { isLang } from '@/lib/lang';
import { discussion, type Solution } from '@/lib/doubt-discussion';
import { cn } from '@/components/ui/cn';
import { CheckedPhoto, smallPhoto } from '@/components/work-check';
import type { WorkCheck } from '@/lib/work-check';

type Doubt =
  | { state: 'asking'; question: string }
  // said: the answer's first line, already said by the teacher while the rest was written.
  | { state: 'answered'; question: string; solution: Solution; lines: Line[]; left: number; said?: string }
  | { state: 'failed'; question: string; reason: string };

// A line of the answer (discussion() order) and where its voice is.
type Line = { who: 'mentor' | 'student'; text: string; token: string; url: string };

// The AI class teaches one chapter for now, Fractions (Class 5, NCERT Maths Mela chapter 2): its lesson
// and a live doubt class (no lesson: the teacher greets the student and waits for fraction doubts; each
// answer plays in the call, then it waits again). The AI refuses doubts on anything else (ai-lesson.ts).
// The student in the call is the real student (their name on Almo's tile): only the teacher speaks,
// and the student answers the quizzes and asks doubts.


/**
 * The student's AI class: pick a lesson and join; the AI teacher (the cat mentor) teaches it with
 * recorded voices. A typed doubt pauses the class; the teacher then answers it live in the same
 * video (says each step in the human voice, writes it on the whiteboard) and the class carries on
 * from the line it stopped at.
 */
// Almo's fraction games: a "class" of its own, so the doubt box beside it works as in any class.
const GAMES_CLASS: Lesson = { key: 'games', chip: 'Games', subject: 'Maths', title: 'Fraction games', steps: [{ who: 'mentor', text: 'Let us play fraction games!' }] };

// Where each class was left, on this device, so joining again carries on from that line (a game or
// a break away from the class never means starting over). Storage can be off: then it starts at 0.
const placeKey = (key: string) => `ai-class-place:${key}`;
function placeOf(key: string) {
  try {
    return Number(localStorage.getItem(placeKey(key))) || 0;
  } catch {
    return 0;
  }
}
function keepPlace(key: string, step: number) {
  try {
    if (step > 0) localStorage.setItem(placeKey(key), String(step));
    else localStorage.removeItem(placeKey(key));
  } catch {
    // private mode or blocked storage: the class just starts from the beginning next time
  }
}

export function AiClassroom({ studentName, checks = {} }: { studentName: string; checks?: { pre?: number; post?: number } }) {
  const [lesson, setLesson] = useState<Lesson | null>(null);
  // The class's language (English, Hindi, Hinglish), kept on this device: the lessons, the teacher's
  // lines, the games, the check and the AI's answers all follow it; the device voice speaks it.
  const [lang, setLangState] = useState<Lang>('en');
  useEffect(() => {
    try {
      const saved = localStorage.getItem('ai-class-lang');
      if (isLang(saved)) setLangState(saved);
    } catch {
      // storage off: English
    }
  }, []);
  useEffect(() => setVoiceLanguage(lang), [lang]);
  const setLang = (l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem('ai-class-lang', l);
    } catch {
      // storage off: for this visit only
    }
  };
  const talk = useMemo(() => classTalk(lang), [lang]);
  const CLASSES = useMemo(() => [fractionsClass(lang)], [lang]);
  const ASK = talk.doubt;
  // Why a doubt wasn't answered: the teacher says it too (recorded), so the class is never silent.
  const FALLBACK: Record<string, string> = { ...talk.sorry, empty: 'Type your doubt first.' };
  // The Fractions class's before-and-after check (src/lib/fraction-check.ts): the scores so far, and
  // which check is on screen (the class holds meanwhile).
  const [scores, setScores] = useState(checks);
  const [check, setCheck] = useState<CheckKind | null>(null);
  const [run, setRun] = useState(0);
  const [sound, setSound] = useState(true);
  const [done, setDone] = useState(false);
  const [doubt, setDoubt] = useState<Doubt | null>(null);
  const [question, setQuestion] = useState('');
  // "Check my work": a photo of the student's working, marked by the AI (/api/work-check).
  const [photo, setPhoto] = useState<{ src: string; check?: WorkCheck; left?: number; error?: string } | null>(null);
  const [explaining, setExplaining] = useState(0); // >0: the answer is playing in the video (a replay bumps it)
  const at = useRef(0); // the lesson line to come back to after a doubt
  const [now, setNow] = useState(0); // the lesson line playing (for the lesson plan)
  const [mic, setMic] = useState(false); // the browser can turn a spoken doubt into text
  const [listening, setListening] = useState(false);
  useEffect(() => {
    setMic(canListen());
  }, []);
  // Hands-free doubts in the doubt class: once the teacher has finished talking (askIdle), the mic
  // listens by itself, again and again, and what the student says is asked. Mute in the call stops it.
  const [askIdle, setAskIdle] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [hearing, setHearing] = useState(false);
  const [heardTick, setHeardTick] = useState(0); // listen again after a silence
  const [notes, setNotes] = useState(false); // the class notes book is open
  // A lesson part's animated story video playing (the lesson holds meanwhile).
  const [story, setStory] = useState<StoryVideo | null>(null);
  // Each class's saved place, read on the device once the class list shows (not during the server render).
  const [places, setPlaces] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!lesson) setPlaces(Object.fromEntries(CLASSES.map((l) => [l.key, placeOf(l.key)])));
  }, [lesson]);
  // A game break: after a lesson part (GAME_BREAKS) the call holds for a short game, once a class.
  // A pause for a game: at the end of a part (GAME_BREAKS), or the child plays the example the
  // teacher just showed (EXAMPLE_GAMES, one round). `key` is the step it holds before, once a class.
  // `final`: the last game, after the class's last part (then "Class complete"); `chosen`: a game the
  // student picked in the doubt class.
  const [breakGame, setBreakGame] = useState<{ key: number; game: GameId; part?: number; round?: Round; final?: boolean; chosen?: boolean } | null>(null);
  // The doubt class: the game that fits the doubt just answered, offered (never forced).
  const [offer, setOffer] = useState<GameId | null>(null);
  const played = useRef(new Set<number>());
  const callRef = useRef<HTMLDivElement>(null);
  // The lesson plan's "Play the game" buttons: that game now, in place of the call (which holds),
  // then the class carries on from where it was.
  const playNow = (game: GameId, round?: Round) => {
    setBreakGame({ key: Date.now(), game, round, chosen: true });
    requestAnimationFrame(() => callRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  // The step a break was just found at: the call holds that line until the break is over.
  const pendingBreak = useRef<number | null>(null);
  const storyRef = useRef<HTMLDivElement>(null);
  const watch = (v: StoryVideo) => {
    setStory(v);
    requestAnimationFrame(() => storyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const notesRef = useRef<HTMLDivElement>(null);
  const openNotes = () => {
    setNotes(true);
    requestAnimationFrame(() => notesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const { camera, blocked: cameraBlocked, start: startCamera, stop: stopCamera, toggle: toggleCamera } = useCamera();

  const voice = useCallback(
    (i: number): Promise<VoiceClip | null> => {
      const s = lesson?.steps[i];
      return Promise.resolve(s ? { url: voiceFile(s, lesson?.clips), text: s.text, who: s.who } : null);
    },
    [lesson],
  );

  // The answer as a little class for the video: the student's question, then the discussion (the
  // cartoon student's follow-ups, the teacher's explanation, pictures, a quiz).
  const answer = useMemo<Lesson | null>(() => {
    if (doubt?.state !== 'answered') return null;
    const { solution } = doubt;
    // The first line was already said (sent ahead of the rest): the class goes on from the second,
    // which takes over its board and pictures.
    let lines = discussion(solution);
    if (doubt.said) {
      const [first, second, ...rest] = lines;
      lines = second ? [{ ...second, board: second.board ?? first!.board, pics: second.pics ?? first!.pics }, ...rest] : rest;
    }
    return {
      key: 'doubt',
      chip: 'Doubt',
      subject: solution.subject,
      title: `Your doubt: ${solution.title}`,
      praise: talk.praise,
      clips: CLASS_VOICE,
      steps: [{ who: 'student', text: doubt.question }, ...lines],
    };
  }, [doubt, talk]);

  // Each line comes with where its voice is (line.url, from /api/lesson): a ready answer's recorded clip,
  // or the teacher's voice made on our server for it (/api/lesson/voice); if that fails, the device
  // voice. All in the same Piper voice as the lessons. The question is shown, not said.
  // The question (line 0) is silent, but waits for the teacher's opener ("Good question!") to finish.
  const answerVoice = useCallback(
    (i: number): Promise<VoiceClip | null> => {
      if (i === 0) return opening.current.then(() => null);
      const line = doubt?.state === 'answered' ? doubt.lines[i - (doubt.said ? 0 : 1)] : undefined;
      return Promise.resolve(line ? { url: line.url, text: line.text, who: line.who } : null);
    },
    [doubt],
  );

  // The teacher's opener (and "let me work it out", if the answer is slow), playing from the moment a
  // doubt is asked: the answer's first line starts once it ends.
  const opening = useRef<Promise<unknown>>(Promise.resolve());
  // The last answer, sent with the next doubt so "I didn't get it" or "why?" is answered about it.
  const earlier = useRef<{ question: string; answer: string; said: string[] } | null>(null);
  const openers = useRef(0);
  // A class line: its recording, else the device voice (a Hindi line not recorded yet).
  const sayLine = (text: string) => playClip(voiceFile({ who: 'mentor', text }, CLASS_VOICE)).done.then((r) => (r === 'ok' ? r : sayOnDevice(text, 'mentor').done));

  // `from`: the line to start at; by default where this class was left last time.
  const join = (l: Lesson, from = l.plan ? placeOf(l.key) : 0) => {
    const start = from > 0 && from < l.steps.length ? from : 0;
    unlockAudio(); // inside the tap, so the class can speak
    if (l.key !== 'games') startCamera(); // the student sees themselves in the call's corner
    setLesson(l);
    setRun((r) => r + 1);
    setSound(true);
    setDone(false);
    setDoubt(null);
    setExplaining(0);
    setAskIdle(false);
    at.current = start;
    setNow(start);
    // A first time through the Fractions class starts with the quick check.
    setCheck(l.key === FRACTIONS_CLASS.key && start === 0 && scores.pre === undefined ? 'pre' : null);
    setBreakGame(null);
    pendingBreak.current = null;
    played.current = new Set();
    setOffer(null);
    earlier.current = null;
    // Wakes the teacher's voice on the server (its model takes a few seconds to load), so the first
    // live answer is spoken at once.
    fetch('/api/lesson/voice?warm=1').catch(() => {});
    preloadClips([...talk.openers, talk.thinking, talk.still, ...Object.values(talk.sorry)].map((text) => voiceFile({ who: 'mentor', text }, CLASS_VOICE)));
  };

  const leave = () => {
    setLesson(null);
    setCheck(null);
    setOffer(null);
    setBreakGame(null);
    pendingBreak.current = null;
    setStory(null);
    setNotes(false);
    stopCamera();
    setDoubt(null);
    setExplaining(0);
  };

  const ask = (e: React.FormEvent) => {
    e.preventDefault();
    if (sound) unlockAudio(); // inside the tap, so the answer can be spoken
    askQuestion(question.trim());
  };

  // The mic (Speak your doubt, or Raise hand in the call): the class pauses so the mic doesn't hear
  // the teacher, and what the student says is asked straight away.
  const speakDoubt = async () => {
    if (listening || doubt?.state === 'asking') return;
    if (sound) unlockAudio(); // inside the tap, so the answer can be spoken
    setListening(true);
    const [heard] = await listenOnce().heard;
    setListening(false);
    if (heard) askQuestion(heard.slice(0, 300));
    else setDoubt({ state: 'failed', question: '…', reason: 'I didn’t hear you. Check the mic is allowed, then try again or type your doubt.' });
  };

  const askQuestion = async (q: string) => {
    if (!lesson || q.length < 3 || doubt?.state === 'asking') return;
    setAskIdle(false);
    setDoubt({ state: 'asking', question: q });
    // The teacher answers at once with a recorded opener while the answer and its voice are made.
    // An AI answer's first line comes ahead of the rest (about 2 s in): it is said straight after the
    // opener; if nothing has come by then, "let me work it out" first.
    let arrived = false;
    let early: Line | null = null;
    // Whether the opener is past the point of saying the early line (then the answer says it itself).
    let opened = !sound;
    let willSay = false;
    let news: () => void = () => {};
    const arriving = new Promise<void>((r) => (news = r));
    const sayEarly = () => {
      opened = true;
      if (!early) return;
      const line = early;
      return playClip(line.url).done.then((r) => (r === 'ok' ? undefined : sayOnDevice(line.text, 'mentor').done));
    };
    opening.current = sound
      ? sayLine(talk.openers[openers.current++ % talk.openers.length]!)
          .then(() => (arrived || early ? undefined : Promise.race([arriving, new Promise((r) => setTimeout(r, 1500))])))
          .then(() => (early || arrived ? sayEarly() : sayLine(talk.thinking).then(sayEarly)))
      : Promise.resolve();
    // An answer the AI writes can take a while: after 12 s the teacher says so, once (more felt like
    // nagging while the student waited).
    const still = setTimeout(() => sound && !arrived && !early && sayLine(talk.still), 12_000);
    const body = JSON.stringify({ question: q, topic: lesson.key === 'ask' ? '' : lesson.title, earlier: earlier.current, lang });
    // JSON lines: an AI answer sends { first } ahead of the rest; every answer ends with one object.
    let data: { solution?: Solution; lines?: Line[]; left?: number; asked?: string; fallback?: string } = {};
    async function streamed() {
      const res = await fetch('/api/lesson', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' }, body });
      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (value) buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n');
        buffer = done ? '' : parts.pop()!;
        for (const part of parts) {
          if (!part.trim()) continue;
          const e = JSON.parse(part);
          if (e.first) {
            early = e.first as Line;
            willSay = !opened;
            news();
          } else data = e;
        }
        if (done) break;
      }
    }
    try {
      try {
        await streamed();
      } catch (err) {
        // A connection that drops mid-stream (some networks cut streamed replies): asked once more as
        // one plain reply, unless the whole answer had already come.
        console.error('[ai-class] streamed answer failed, asking again:', err);
        if (!data.solution && !data.fallback) {
          const res = await fetch('/api/lesson', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
          data = await res.json();
        }
      }
      const said = willSay && early && data.lines?.[0]?.text === (early as Line).text ? (early as Line).text : undefined;
      arrived = true;
      clearTimeout(still);
      if (data.solution) {
        const solution: Solution = data.solution;
        earlier.current = { question: data.asked ?? q, answer: solution.answer, said: solution.steps.map((s) => s.say) };
        setDoubt({ state: 'answered', question: q, solution: data.solution, lines: data.lines!, left: data.left!, said });
        setExplaining((n) => n + 1);
        setQuestion('');
      } else {
        // The AI teacher answers every doubt here: none goes to the batch teacher.
        const reason = FALLBACK[data.fallback ?? ''] ?? talk.sorry.error!;
        setDoubt({ state: 'failed', question: q, reason });
        if (sound && reason !== FALLBACK.empty) opening.current.then(() => sayLine(reason));
      }
    } catch {
      arrived = true;
      clearTimeout(still);
      setDoubt({ state: 'failed', question: q, reason: 'No connection. Check your internet and try again.' });
    }
  };

  const askLatest = useRef(askQuestion);
  askLatest.current = askQuestion;
  const handsFree =
    lesson?.key === 'ask' && mic && !micMuted && askIdle && explaining === 0 && doubt?.state !== 'asking' && !listening && !breakGame;
  useEffect(() => {
    if (!handsFree || micBlocked()) return;
    let stopped = false;
    const l = listenOnce();
    setHearing(true);
    l.heard.then(([heard]) => {
      if (stopped) return;
      setHearing(false);
      if (heard && heard.trim().length >= 3) askLatest.current(heard.slice(0, 300));
      else if (!micBlocked()) setTimeout(() => !stopped && setHeardTick((t) => t + 1), 300);
    });
    return () => {
      stopped = true;
      l.stop();
      setHearing(false);
    };
  }, [handsFree, heardTick]);

  const checkPhoto = async (file: File | undefined) => {
    if (!file) return;
    if (photo) URL.revokeObjectURL(photo.src);
    const src = URL.createObjectURL(file);
    setPhoto({ src });
    try {
      const form = new FormData();
      form.set('photo', await smallPhoto(file), 'work.jpg');
      if (question.trim()) form.set('note', question.trim());
      const data = await fetch('/api/work-check', { method: 'POST', body: form }).then((r) => r.json());
      setPhoto({ src, check: data.check, left: data.left, error: data.check ? undefined : data.error ?? 'The AI couldn’t check this photo.' });
    } catch {
      setPhoto({ src, error: 'No connection. Check your internet and try again.' });
    }
  };

  const backToLesson = () => {
    setExplaining(0);
    setDoubt(null);
    if (lesson?.key === 'ask') setAskIdle(true);
  };

  if (!lesson) {
    return (
      <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Class language">
        <span className="text-sm font-medium text-ink-muted">Language / भाषा:</span>
        {LANGS.map((l) => (
          <button
            key={l.id}
            type="button"
            role="radio"
            aria-checked={lang === l.id}
            onClick={() => setLang(l.id)}
            className={cn(
              'min-h-[40px] rounded-full border px-4 text-sm font-semibold transition-colors',
              lang === l.id ? 'border-primary-600 bg-primary-600 text-white' : 'border-line-strong bg-surface text-ink hover:bg-surface-muted',
            )}
          >
            {l.label}
          </button>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="border-primary-600">
          <CardContent className="flex h-full flex-col gap-3 pt-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-primary-700">Live doubt class</p>
              <p className="mt-1 font-semibold text-ink">Ask the AI teacher about fractions</p>
              <p className="mt-1 text-sm text-ink-muted">Say or type any doubt about fractions; the teacher explains it in the call.</p>
            </div>
            <Button className="mt-auto self-start" onClick={() => join(ASK)}>
              Start live doubt class
            </Button>
          </CardContent>
        </Card>
        <Card className="border-accent">
          <CardContent className="flex h-full flex-col gap-3 pt-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-accent">New · a story with Almo</p>
              <p className="mt-1 font-semibold text-ink">Almo&apos;s Big Day at Home</p>
              <p className="mt-1 text-sm text-ink-muted">Dadi arrives tonight! Help Almo get the house ready, one room at a time.</p>
            </div>
            <Link href="/student/ai-class/big-day" className={buttonVariants({ className: 'mt-auto self-start' })}>
              Start the day
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex h-full flex-col gap-3 pt-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-accent">Play with Almo</p>
              <p className="mt-1 font-semibold text-ink">Fraction games</p>
              <p className="mt-1 text-sm text-ink-muted">Pizza Party, Chocolate Share and Ant Jump: play with fractions and win stars.</p>
            </div>
            <Button className="mt-auto self-start" onClick={() => join(GAMES_CLASS)}>
              Play games
            </Button>
          </CardContent>
        </Card>
        {CLASSES.map((l) => (
          <Card key={l.key}>
            <CardContent className="flex h-full flex-col gap-3 pt-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-subtle">{l.subject}</p>
                <p className="mt-1 font-semibold text-ink">{l.title}</p>
                <p className="mt-1 text-sm text-ink-muted">
                  {l.steps.length} steps · about {Math.max(1, Math.round(l.steps.length / 6))} min
                </p>
              </div>
              {(places[l.key] ?? 0) > 0 ? (
                <div className="mt-auto flex flex-wrap items-center gap-2">
                  <Button onClick={() => join(l)}>
                    Continue from part {(l.plan?.findLastIndex((p) => p.from <= places[l.key]!) ?? 0) + 1}
                  </Button>
                  <Button variant="ghost" onClick={() => join(l, 0)}>
                    Start over
                  </Button>
                </div>
              ) : (
                <Button className="mt-auto self-start" onClick={() => join(l)}>
                  Join class
                </Button>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <div className="flex flex-col gap-3">
        <div ref={callRef} className="relative scroll-mt-20">
          {/* The games stay mounted (and keep their round) while a doubt's answer plays in the call. */}
          {lesson.key === 'games' && (
            <div className={answer && explaining > 0 ? 'hidden' : undefined}>
              <FractionGames
                lang={lang}
                sound={sound}
                studentName={studentName}
                quiet={doubt?.state === 'asking' || listening || explaining > 0}
                onRound={(r) => void saveGameRound(r.game, r.round, r.tries)}
              />
            </div>
          )}
          {answer && explaining > 0 ? (
            <VideoCall
              key={`doubt-${explaining}`}
              lesson={answer}
              studentName={studentName}
              camera={camera}
              onCamera={toggleCamera}
              sound={sound}
              onSoundChange={setSound}
              voice={answerVoice}
              interactive
              initialStep={1}
              // Back to the lesson where it stopped (the live doubt class back to listening, not greeting again).
              onFinished={() => {
                setExplaining(0);
                if (lesson.key === 'ask') setAskIdle(true);
                // A game about what was just asked, for the student to play if they like.
                if (doubt?.state === 'answered') setOffer(gameForDoubt(`${doubt.question} ${doubt.solution.title}`));
              }}
            />
          ) : lesson.key === 'games' ? null : (
            <div className={breakGame || check ? 'hidden' : undefined}>
            <VideoCall
              key={`${lesson.key}-${run}`}
              lesson={lesson}
              studentName={studentName}
              camera={camera}
              onCamera={toggleCamera}
              initialStep={at.current}
              onStep={(s) => {
                // Reached by finishing the line before (not by a jump in the lesson plan or a rejoin).
                const natural = s === at.current + 1;
                at.current = s;
                setNow(s);
                if (lesson.plan) keepPlace(lesson.key, s);
                if (!natural || lesson.key !== 'fractions-ncert' || played.current.has(s)) return;
                // The next part has just begun: the part before it may have its game first; else the
                // line just said may be an example for the child to play.
                const part = lesson.plan?.findIndex((p, i) => i > 0 && p.from === s) ?? -1;
                const game = part > 0 ? GAME_BREAKS[part - 1] : undefined;
                const example = EXAMPLE_GAMES[s - 1];
                const next = game ? { key: s, game, part: part - 1 } : example ? { key: s, game: example.game, round: example.round } : null;
                if (next) {
                  played.current.add(s);
                  pendingBreak.current = s;
                  setBreakGame(next);
                }
              }}
              holdBefore={(s) => pendingBreak.current === s}
              sound={sound}
              onSoundChange={setSound}
              voice={voice}
              interactive
              onRaiseHand={mic ? speakDoubt : undefined}
              listening={listening || hearing}
              onMuteChange={setMicMuted}
              // The live doubt class holds once it has greeted the student: it doesn't greet again after each doubt.
              paused={doubt?.state === 'asking' || listening || (lesson.key === 'ask' && askIdle) || !!story || !!breakGame || !!check}
              onFinished={() => {
                if (lesson.key === 'ask') return setAskIdle(true);
                keepPlace(lesson.key, 0); // finished: next time it starts from the beginning
                // The last game first (once a class), then "Class complete".
                if (lesson.plan && !played.current.has(-1)) {
                  played.current.add(-1);
                  return setBreakGame({ key: -1, game: FINAL_GAME, final: true });
                }
                setDone(true);
              }}
            />
            </div>
          )}
          {check && (
            <FractionCheck
              lang={lang}
              key={check}
              kind={check}
              before={scores.pre}
              onSubmit={(picks) => saveCheck(check, picks)}
              onSkip={() => setCheck(null)}
              onDone={(score) => {
                if (score !== null) setScores((s) => ({ ...s, [check]: score }));
                if (check === 'post') setDone(true);
                setCheck(null);
              }}
            />
          )}
          {/* A game break: kept (and quiet) while a doubt's answer plays in the call. */}
          {breakGame && (
            <div className={answer && explaining > 0 ? 'hidden' : 'flex flex-col gap-2'}>
              <p className="text-sm font-semibold text-accent">
                {breakGame.final
                  ? 'Last game of the class!'
                  : breakGame.chosen
                    ? lesson.key === 'ask'
                      ? 'Game time: play, then ask your next doubt!'
                      : 'Game time! The class carries on when you are done.'
                    : breakGame.part !== undefined
                      ? `Game break: let us practise ${lesson.plan?.[breakGame.part]?.title.toLowerCase() ?? 'fractions'}!`
                      : 'Your turn: play the example the teacher just showed!'}
              </p>
              <FractionGames
                lang={lang}
                key={breakGame.key}
                only={breakGame.game}
                maxRounds={BREAK_ROUNDS}
                rounds={breakGame.round && [breakGame.round]}
                opening={breakGame.round && exampleIntro(lang)}
                sound={sound}
                studentName={studentName}
                quiet={doubt?.state === 'asking' || listening || explaining > 0}
                onRound={(r) => void saveGameRound(r.game, r.round, r.tries)}
                onDone={() => {
                  pendingBreak.current = null;
                  // After the last game: the after-class check, then "Class complete".
                  if (breakGame.final) setCheck('post');
                  setBreakGame(null);
                }}
              />
            </div>
          )}
          {done && (
            <div className="anim-rise absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl bg-white/95 p-6 text-center">
              <p className="text-2xl">⭐</p>
              <p className="font-semibold text-ink">Class complete: {lesson.title}</p>
              {lesson.key === FRACTIONS_CLASS.key && scores.pre !== undefined && scores.post !== undefined && (
                <p className="text-sm text-ink-muted">
                  Your check: {scores.pre}/5 before the class, {scores.post}/5 after.
                </p>
              )}
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="secondary" onClick={() => join(lesson, 0)}>
                  Watch again
                </Button>
                <Button variant="secondary" onClick={openNotes}>
                  Open class notes
                </Button>
                <Button onClick={leave}>Pick another class</Button>
              </div>
            </div>
          )}
        </div>
        {/* The doubt class: a game about the doubt just answered, and any game while thinking of the next. */}
        {lesson.key === 'ask' && !breakGame && explaining === 0 && doubt?.state !== 'asking' && (
          <Card>
            <CardContent className="flex flex-col gap-3 pt-5">
              {offer && (
                <Button
                  className="self-start"
                  onClick={() => {
                    setBreakGame({ key: Date.now(), game: offer, chosen: true });
                    setOffer(null);
                  }}
                >
                  Play a game about this: {gameText(offer, lang).title}
                </Button>
              )}
              <div>
                <p className="text-sm text-ink-muted">Or play any fraction game while you think of a doubt:</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {GAMES.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setBreakGame({ key: Date.now(), game: g.id, chosen: true })}
                      className="min-h-[40px] rounded-full border border-line-strong px-3 text-sm font-medium text-ink hover:bg-surface-muted"
                    >
                      {g.title}
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        )}
        {cameraBlocked && <p className="text-sm text-danger">{CAMERA_BLOCKED}</p>}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={leave}>
            Leave class
          </Button>
          {lesson.key !== 'ask' && lesson.key !== 'games' && (
            <Button variant="secondary" onClick={() => (notes ? setNotes(false) : openNotes())}>
              {notes ? 'Close class notes' : 'Class notes'}
            </Button>
          )}
        </div>
        {story && (
          <div ref={storyRef} className="scroll-mt-20">
            <Card>
              <CardContent className="flex flex-col gap-3 pt-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold text-ink">Story: {story.title}</p>
                  <Button variant="ghost" size="sm" onClick={() => setStory(null)}>
                    Close
                  </Button>
                </div>
                {/* Animated with HyperFrames (videos/<id>/), rendered on GitHub Actions. */}
                <video
                  key={story.id}
                  src={`/videos/${story.id}.mp4`}
                  controls
                  autoPlay
                  playsInline
                  className="aspect-video w-full rounded-lg bg-ink"
                  onEnded={() => setStory(null)}
                >
                  {story.lines.join(' ')}
                </video>
              </CardContent>
            </Card>
          </div>
        )}
        {notes && lesson.key !== 'ask' && lesson.key !== 'games' && (
          <div ref={notesRef} className="scroll-mt-20">
            <Card>
              <CardContent className="pt-5">
                <p className="mb-4 font-semibold text-ink">Class notes: {lesson.title}</p>
                <ClassNotebook lesson={lesson} />
              </CardContent>
            </Card>
          </div>
        )}
        {lesson.plan && (
          <Card>
            <CardContent className="pt-5">
              <p className="font-semibold text-ink">Lesson plan</p>
              <p className="text-sm text-ink-muted">Following NCERT Maths Mela, chapter 2. Tap a part to go to it.</p>
              <ol className="mt-3 flex flex-col gap-1">
                {lesson.plan.map((p, i) => {
                  const current = now >= p.from && now < (lesson.plan![i + 1]?.from ?? lesson.steps.length);
                  return (
                    <li key={p.title}>
                      <button
                        type="button"
                        onClick={() => {
                          setBreakGame(null);
                          pendingBreak.current = null;
                          at.current = p.from;
                          setNow(p.from);
                          setDone(false);
                          setExplaining(0);
                          setRun((r) => r + 1);
                        }}
                        aria-current={current ? 'step' : undefined}
                        className={cn('w-full rounded-lg px-3 py-2 text-left text-sm', current ? 'bg-primary-50 text-ink' : 'text-ink-muted hover:bg-canvas')}
                      >
                        <span className={cn('font-medium', current && 'text-primary-700')}>
                          {i + 1}. {p.title}
                        </span>
                        <span className="block text-xs text-ink-subtle">{p.goal}</span>
                      </button>
                      {storyFor(i) && (
                        <button
                          type="button"
                          onClick={() => watch(storyFor(i)!)}
                          className="ml-3 mt-0.5 inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-2 text-xs font-semibold text-primary-700 hover:bg-primary-50"
                        >
                          <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                            <path fill="currentColor" d="M8 5v14l11-7z" />
                          </svg>
                          Watch the story: {storyFor(i)!.title}
                        </button>
                      )}
                      {/* The part's game, and the teacher's example in it, to play any time. */}
                      {lesson.key === FRACTIONS_CLASS.key &&
                        [
                          ...[i === lesson.plan!.length - 1 ? FINAL_GAME : GAME_BREAKS[i]]
                            .filter((g): g is GameId => !!g)
                            .map((g) => ({ g, round: undefined as Round | undefined, label: `Play the game: ${gameText(g, lang).title}` })),
                          ...Object.entries(EXAMPLE_GAMES)
                            .filter(([step]) => Number(step) >= p.from && Number(step) < (lesson.plan![i + 1]?.from ?? lesson.steps.length))
                            .map(([, e]) => ({ g: e.game, round: e.round, label: `Play the example: ${e.round.n}/${e.round.d} in ${gameText(e.game, lang).title}` })),
                        ].map(({ g, round, label }) => (
                          <button
                            key={label}
                            type="button"
                            onClick={() => playNow(g, round)}
                            className="ml-3 mt-0.5 inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-2 text-xs font-semibold text-accent hover:bg-accent-soft"
                          >
                            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                              <rect x="2" y="7" width="20" height="11" rx="5" />
                              <path d="M7 11v3M5.5 12.5h3M15.5 12h.01M18 13.5h.01" />
                            </svg>
                            {label}
                          </button>
                        ))}
                    </li>
                  );
                })}
              </ol>
            </CardContent>
          </Card>
        )}
      </div>

      <Card>
        <CardContent className="flex flex-col gap-4 pt-5">
          <div>
            <p className="font-semibold text-ink">Ask the AI teacher a doubt</p>
            <p className="text-sm text-ink-muted">
              {mic && lesson.key === 'ask'
                ? 'Just say your doubt: when the teacher stops talking, it listens (Mute in the call to stop). Or type it. '
                : mic
                  ? 'Tap Speak your doubt (or Raise hand in the class) and say it, or type it. '
                  : ''}
              The teacher answers it live in the class, then carries on. 10 doubts a day.
            </p>
          </div>

          <form onSubmit={ask} className="flex flex-col gap-2">
            <textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              maxLength={300}
              rows={3}
              placeholder={
                lesson.key === 'ask'
                  ? 'e.g. How do I add 1/3 and 1/4? Why is 2/4 the same as 1/2?'
                  : `e.g. I didn’t understand ${lesson.title.toLowerCase()}. Can you explain again?`
              }
              className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-100"
            />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={question.trim().length < 3 || doubt?.state === 'asking'}>
                {doubt?.state === 'asking' ? 'Thinking…' : 'Ask doubt'}
              </Button>
              {mic && (
                <Button type="button" variant="secondary" onClick={speakDoubt} disabled={listening}>
                  <MicIcon />
                  {listening ? 'Listening…' : 'Speak your doubt'}
                </Button>
              )}
            </div>
          </form>

          <div className="flex flex-col gap-2 border-t border-line pt-4">
            <p className="text-sm text-ink-muted">Stuck on a sum in your notebook? Send a photo of your working: the AI ticks what’s right and circles the first mistake with a hint. 5 a day.</p>
            <label className="self-start">
              <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => checkPhoto(e.target.files?.[0])} disabled={!!photo && !photo.check && !photo.error} />
              <span className="inline-flex h-9 cursor-pointer items-center rounded-md border border-line-strong bg-surface px-3 text-sm font-medium text-ink hover:bg-canvas">
                {photo && !photo.check && !photo.error ? 'Checking your work…' : 'Check my work (photo)'}
              </span>
            </label>
            {photo?.check && (
              <>
                <CheckedPhoto src={photo.src} check={photo.check} />
                <p className="text-xs text-ink-subtle">{photo.left} photo check{photo.left === 1 ? '' : 's'} left today.</p>
              </>
            )}
            {photo?.error && <p className="text-sm text-ink">{photo.error}</p>}
          </div>

          {doubt && (
            <div className="flex flex-col gap-3 rounded-xl border border-line bg-canvas p-4" aria-live="polite">
              <div className="flex items-start gap-3">
                <Almo
                  view="head"
                  mood={doubt.state === 'answered' ? 'yay' : 'hmm'}
                  className="h-12 w-12 flex-none"
                />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-ink-subtle">You asked</p>
                  <p className="text-sm text-ink">{doubt.question}</p>
                </div>
              </div>

              {doubt.state === 'asking' && <p className="text-sm text-ink-muted">The teacher is thinking…</p>}

              {doubt.state === 'answered' && (
                <>
                  <ul className="flex flex-col gap-1 text-sm text-ink">
                    {doubt.solution.steps.map((s, i) => (
                      <li key={i}>
                        <span className={s.who === 'mentor' ? 'font-semibold text-primary-700' : 'font-semibold text-accent'}>
                          {s.who === 'mentor' ? 'Mentor' : 'You'}:
                        </span>{' '}
                        {s.say}
                      </li>
                    ))}
                  </ul>
                  <p className="rounded-lg bg-primary-50 px-3 py-2 text-sm font-medium text-primary-700">{doubt.solution.answer}</p>
                  <p className="text-xs text-ink-subtle">
                    {doubt.left} doubt{doubt.left === 1 ? '' : 's'} left today. AI answers can be wrong: check with your teacher if unsure.
                  </p>
                </>
              )}

              {doubt.state === 'failed' && <p className="text-sm text-ink">{doubt.reason}</p>}

              {doubt.state !== 'asking' && (
                <div className="flex flex-wrap gap-2">
                  {doubt.state === 'answered' && (
                    <>
                      <Button variant="secondary" onClick={() => askQuestion('I didn’t get it. Can you explain it in a simpler way?')}>
                        I didn’t get it
                      </Button>
                      <Button variant="secondary" onClick={() => askQuestion('Can you show me another example?')}>
                        Another example
                      </Button>
                    </>
                  )}
                  {doubt.state === 'answered' && explaining === 0 && (
                    <Button variant="secondary" onClick={() => setExplaining((n) => n + 1)}>
                      Watch the answer again
                    </Button>
                  )}
                  <Button variant={explaining > 0 ? 'secondary' : 'ghost'} onClick={backToLesson}>
                    {explaining > 0 ? 'Back to the lesson' : 'Close'}
                  </Button>
                </div>
              )}
            </div>
          )}
          <p className="text-xs text-ink-subtle">Doubts are answered by Google’s Gemini AI; don’t type personal details.</p>
        </CardContent>
      </Card>
    </div>
  );
}
