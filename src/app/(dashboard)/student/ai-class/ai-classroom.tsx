'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Almo } from '@/components/landing/almo';
import { MicIcon, VideoCall, type VoiceClip } from '@/components/landing/video-call';
import { canListen, listenOnce, micBlocked } from '@/components/landing/listen';
import { playClip, unlockAudio } from '@/components/landing/device-voice';
import { CLASS_PRAISE, CLASS_VOICE, DOUBT_CLASS as ASK, FRACTIONS_CLASS, THINKING, voiceFile, type Lesson } from '@/components/landing/lessons';
import { discussion, type Solution } from '@/lib/doubt-discussion';
import { postDoubtMessage } from '@/lib/doubt-actions';
import { cn } from '@/components/ui/cn';
import { CheckedPhoto, smallPhoto } from '@/components/work-check';
import type { WorkCheck } from '@/lib/work-check';

type Doubt =
  | { state: 'asking'; question: string }
  | { state: 'answered'; question: string; solution: Solution; lines: Line[]; left: number }
  | { state: 'failed'; question: string; reason: string; forward?: Forward };

// An unanswered doubt goes to the batch teacher's doubt chat: on its own with one batch; with
// several, the student taps which one.
// `tap`: the student picks (or confirms) the batch; a doubt heard hands-free is never sent by itself.
type Forward = { state: 'choose'; tap?: boolean } | { state: 'sending' } | { state: 'sent'; batch: { id: string; name: string } } | { state: 'error'; message: string };

// A line of the answer (discussion() order) and where its voice is.
type Line = { who: 'mentor' | 'student'; text: string; token: string; url: string };

// The AI class teaches one chapter for now, Fractions (Class 5, NCERT Maths Mela chapter 2): its lesson
// and a live doubt class (no lesson: the teacher greets the student and waits for fraction doubts; each
// answer plays in the call, then it waits again). The AI refuses doubts on anything else (ai-lesson.ts).
// The student in the call is the real student (their name on Almo's tile): only the teacher speaks,
// and the student answers the quizzes and asks doubts.
const CLASSES = [FRACTIONS_CLASS];

const FALLBACK: Record<string, string> = {
  limit: 'You’ve used today’s 10 AI doubts.',
  'off-topic': 'I can only help with fractions in this class. Try a doubt about fractions.',
  empty: 'Type your doubt first.',
};

/**
 * The student's AI class: pick a lesson and join; the AI teacher (the cat mentor) teaches it with
 * recorded voices. A typed doubt pauses the class; the teacher then answers it live in the same
 * video (says each step in the human voice, writes it on the whiteboard) and the class carries on
 * from the line it stopped at.
 */
export function AiClassroom({ studentId, studentName, batches }: { studentId: string; studentName: string; batches: { id: string; name: string }[] }) {
  const [lesson, setLesson] = useState<Lesson | null>(null);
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
    return {
      key: 'doubt',
      chip: 'Doubt',
      subject: solution.subject,
      title: `Your doubt: ${solution.title}`,
      praise: CLASS_PRAISE,
      clips: CLASS_VOICE,
      steps: [{ who: 'student', text: doubt.question }, ...discussion(solution)],
    };
  }, [doubt]);

  // Each line comes with where its voice is (line.url, from /api/lesson): a ready answer's recorded clip,
  // or the teacher's voice made on our server for it (/api/lesson/voice); if that fails, the device
  // voice. All in the same Piper voice as the lessons. The question is shown, not said.
  const answerVoice = useCallback(
    (i: number): Promise<VoiceClip | null> => {
      const line = doubt?.state === 'answered' ? doubt.lines[i - 1] : undefined;
      return Promise.resolve(line ? { url: line.url, text: line.text, who: line.who } : null);
    },
    [doubt],
  );

  const join = (l: Lesson) => {
    unlockAudio(); // inside the tap, so the class can speak
    setLesson(l);
    setRun((r) => r + 1);
    setSound(true);
    setDone(false);
    setDoubt(null);
    setExplaining(0);
    setAskIdle(false);
    at.current = 0;
    setNow(0);
    // Wakes the teacher's voice on the server (its model takes a few seconds to load), so the first
    // live answer is spoken at once.
    fetch('/api/lesson/voice?warm=1').catch(() => {});
  };

  const leave = () => {
    setLesson(null);
    setDoubt(null);
    setExplaining(0);
  };

  const forward = async (question: string, batch: { id: string; name: string }) => {
    setDoubt((d) => (d?.state === 'failed' ? { ...d, forward: { state: 'sending' } } : d));
    const form = new FormData();
    form.set('batchId', batch.id);
    form.set('studentId', studentId);
    form.set('body', `Doubt from the AI class (${lesson?.title}): ${question}`);
    const res = await postDoubtMessage(undefined, form).catch(() => ({ error: 'Couldn’t send it. Try again.' }));
    const next: Forward = res.error ? { state: 'error', message: res.error } : { state: 'sent', batch };
    setDoubt((d) => (d?.state === 'failed' && d.question === question ? { ...d, forward: next } : d));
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

  const askQuestion = async (q: string, heardHandsFree = false) => {
    if (!lesson || q.length < 3 || doubt?.state === 'asking') return;
    setAskIdle(false);
    setDoubt({ state: 'asking', question: q });
    // Most answers come at once; one the AI writes takes a few seconds, so if none has come in 0.7 s
    // the teacher says so straight away (a recorded line) and the student isn't left in silence.
    const thinking = setTimeout(() => sound && playClip(voiceFile({ who: 'mentor', text: THINKING }, CLASS_VOICE)), 700);
    try {
      const res = await fetch('/api/lesson', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q, topic: lesson.key === 'ask' ? '' : lesson.title }),
      });
      const data = await res.json();
      clearTimeout(thinking);
      if (data.solution) {
        setDoubt({ state: 'answered', question: q, solution: data.solution, lines: data.lines, left: data.left });
        setExplaining((n) => n + 1);
        setQuestion('');
      } else {
        const reason = FALLBACK[data.fallback] ?? 'The AI teacher can’t answer right now.';
        // A study doubt the AI couldn't answer goes to the teacher; an off-topic one doesn't.
        const toTeacher = data.fallback !== 'off-topic' && data.fallback !== 'empty' && batches.length > 0;
        setDoubt({ state: 'failed', question: q, reason, forward: toTeacher ? { state: 'choose', tap: heardHandsFree } : undefined });
        if (toTeacher) {
          setQuestion('');
          if (batches.length === 1 && !heardHandsFree) forward(q, batches[0]!);
        }
      }
    } catch {
      clearTimeout(thinking);
      setDoubt({ state: 'failed', question: q, reason: 'No connection. Check your internet and try again.' });
    }
  };

  const askLatest = useRef(askQuestion);
  askLatest.current = askQuestion;
  const handsFree =
    lesson?.key === 'ask' && mic && !micMuted && askIdle && explaining === 0 && doubt?.state !== 'asking' && !listening;
  useEffect(() => {
    if (!handsFree || micBlocked()) return;
    let stopped = false;
    const l = listenOnce();
    setHearing(true);
    l.heard.then(([heard]) => {
      if (stopped) return;
      setHearing(false);
      if (heard && heard.trim().length >= 3) askLatest.current(heard.slice(0, 300), true);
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
  };

  if (!lesson) {
    return (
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
              <Button className="mt-auto self-start" onClick={() => join(l)}>
                Join class
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <div className="flex flex-col gap-3">
        <div className="relative">
          {answer && explaining > 0 ? (
            <VideoCall
              key={`doubt-${explaining}`}
              lesson={answer}
              studentName={studentName}
              sound={sound}
              onSoundChange={setSound}
              voice={answerVoice}
              interactive
              initialStep={1}
              onFinished={() => setExplaining(0)}
            />
          ) : (
            <VideoCall
              key={`${lesson.key}-${run}`}
              lesson={lesson}
              studentName={studentName}
              initialStep={at.current}
              onStep={(s) => {
                at.current = s;
                setNow(s);
              }}
              sound={sound}
              onSoundChange={setSound}
              voice={voice}
              interactive
              onRaiseHand={mic ? speakDoubt : undefined}
              listening={listening || hearing}
              onMuteChange={setMicMuted}
              paused={doubt?.state === 'asking' || listening}
              onFinished={() => (lesson.key === 'ask' ? setAskIdle(true) : setDone(true))}
            />
          )}
          {done && (
            <div className="anim-rise absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl bg-white/95 p-6 text-center">
              <p className="text-2xl">⭐</p>
              <p className="font-semibold text-ink">Class complete: {lesson.title}</p>
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="secondary" onClick={() => join(lesson)}>
                  Watch again
                </Button>
                <Button onClick={leave}>Pick another class</Button>
              </div>
            </div>
          )}
        </div>
        <Button variant="outline" className="self-start" onClick={leave}>
          Leave class
        </Button>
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

              {doubt.state === 'failed' && (
                <>
                  <p className="text-sm text-ink">{doubt.reason}</p>
                  {doubt.forward?.state === 'choose' && (batches.length > 1 || doubt.forward.tap) && (
                    <div className="flex flex-col gap-2">
                      <p className="text-sm text-ink-muted">Send it to your teacher:</p>
                      <div className="flex flex-wrap gap-2">
                        {batches.map((b) => (
                          <Button key={b.id} size="sm" variant="secondary" onClick={() => forward(doubt.question, b)}>
                            {b.name}
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}
                  {(doubt.forward?.state === 'sending' || (doubt.forward?.state === 'choose' && batches.length === 1 && !doubt.forward.tap)) && (
                    <p className="text-sm text-ink-muted">Sending it to your teacher…</p>
                  )}
                  {doubt.forward?.state === 'sent' && (
                    <p className="rounded-lg bg-success-soft px-3 py-2 text-sm font-medium text-success">
                      Sent to your teacher in {doubt.forward.batch.name}. The reply will be in{' '}
                      <Link href={`/student/batches/${doubt.forward.batch.id}`} className="underline">
                        that batch’s Doubts
                      </Link>
                      .
                    </p>
                  )}
                  {doubt.forward?.state === 'error' && <p className="text-sm text-danger">{doubt.forward.message}</p>}
                </>
              )}

              {doubt.state !== 'asking' && (
                <div className="flex flex-wrap gap-2">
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
