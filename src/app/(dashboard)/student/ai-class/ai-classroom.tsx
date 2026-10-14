'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Almo } from '@/components/landing/almo';
import { VideoCall, type VoiceClip } from '@/components/landing/video-call';
import { sayOnDevice, unlockAudio } from '@/components/landing/device-voice';
import { LESSONS, voiceFile, type Lesson } from '@/components/landing/lessons';
import type { Solution } from '@/lib/ai-lesson';
import { postDoubtMessage } from '@/lib/doubt-actions';

type Doubt =
  | { state: 'asking'; question: string }
  | { state: 'answered'; question: string; solution: Solution; left: number }
  | { state: 'failed'; question: string; reason: string; forward?: Forward };

// An unanswered doubt goes to the batch teacher's doubt chat: on its own with one batch; with
// several, the student taps which one.
type Forward = { state: 'choose' } | { state: 'sending' } | { state: 'sent'; batch: { id: string; name: string } } | { state: 'error'; message: string };

const FALLBACK: Record<string, string> = {
  limit: 'You’ve used today’s 3 AI doubts.',
  'off-topic': 'I can only help with study questions. Try asking about the lesson.',
  empty: 'Type your doubt first.',
};

/**
 * The student's AI class: pick a lesson and join; the AI teacher (the cat mentor) teaches it with
 * recorded voices. A typed doubt pauses the class, the teacher answers it step by step (read out in
 * the device voice), and "Back to the lesson" carries on from the same line.
 */
export function AiClassroom({ studentId, batches }: { studentId: string; batches: { id: string; name: string }[] }) {
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [run, setRun] = useState(0);
  const [sound, setSound] = useState(true);
  const [done, setDone] = useState(false);
  const [doubt, setDoubt] = useState<Doubt | null>(null);
  const [question, setQuestion] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const stopSpeech = useRef<() => void>(() => {});

  const voice = useCallback(
    (i: number): Promise<VoiceClip | null> => {
      const s = lesson?.steps[i];
      return Promise.resolve(s ? { url: voiceFile(s), text: s.text, who: s.who } : null);
    },
    [lesson],
  );

  const join = (l: Lesson) => {
    unlockAudio(); // inside the tap, so the class can speak
    setLesson(l);
    setRun((r) => r + 1);
    setSound(true);
    setDone(false);
    setDoubt(null);
  };

  const leave = () => {
    stopSpeech.current();
    setLesson(null);
    setDoubt(null);
  };

  // The teacher reads the answer aloud (device voice: the free tier can't record a voice per doubt).
  useEffect(() => {
    if (doubt?.state !== 'answered' || !sound) return;
    const said = sayOnDevice([...doubt.solution.steps, `So, ${doubt.solution.answer}`].join(' '), 'mentor');
    stopSpeech.current = said.stop;
    setSpeaking(true);
    said.done.then(() => setSpeaking(false));
    return () => {
      said.stop();
      setSpeaking(false);
    };
  }, [doubt, sound]);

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

  const ask = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!lesson || q.length < 3 || doubt?.state === 'asking') return;
    if (sound) unlockAudio(); // inside the tap, so the answer can be read aloud
    setDoubt({ state: 'asking', question: q });
    try {
      const res = await fetch('/api/lesson', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q, topic: lesson.title }),
      });
      const data = await res.json();
      if (data.solution) {
        setDoubt({ state: 'answered', question: q, solution: data.solution, left: data.left });
        setQuestion('');
      } else {
        const reason = FALLBACK[data.fallback] ?? 'The AI teacher can’t answer right now.';
        // A study doubt the AI couldn't answer goes to the teacher; an off-topic one doesn't.
        const toTeacher = data.fallback !== 'off-topic' && data.fallback !== 'empty' && batches.length > 0;
        setDoubt({ state: 'failed', question: q, reason, forward: toTeacher ? { state: 'choose' } : undefined });
        if (toTeacher) {
          setQuestion('');
          if (batches.length === 1) forward(q, batches[0]!);
        }
      }
    } catch {
      setDoubt({ state: 'failed', question: q, reason: 'No connection. Check your internet and try again.' });
    }
  };

  const backToLesson = () => {
    stopSpeech.current();
    setDoubt(null);
  };

  if (!lesson) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {LESSONS.map((l) => (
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
          <VideoCall
            key={`${lesson.key}-${run}`}
            lesson={lesson}
            sound={sound}
            onSoundChange={setSound}
            voice={voice}
            paused={!!doubt}
            onFinished={() => setDone(true)}
          />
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
      </div>

      <Card>
        <CardContent className="flex flex-col gap-4 pt-5">
          <div>
            <p className="font-semibold text-ink">Ask the AI teacher a doubt</p>
            <p className="text-sm text-ink-muted">The class pauses while the teacher answers. 3 doubts a day.</p>
          </div>

          <form onSubmit={ask} className="flex flex-col gap-2">
            <textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              maxLength={300}
              rows={3}
              placeholder={`e.g. I didn’t understand ${lesson.title.toLowerCase()}. Can you explain again?`}
              className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-100"
            />
            <Button type="submit" className="self-start" disabled={question.trim().length < 3 || doubt?.state === 'asking'}>
              {doubt?.state === 'asking' ? 'Thinking…' : 'Ask doubt'}
            </Button>
          </form>

          {doubt && (
            <div className="flex flex-col gap-3 rounded-xl border border-line bg-canvas p-4" aria-live="polite">
              <div className="flex items-start gap-3">
                <Almo
                  view="head"
                  mood={doubt.state === 'answered' ? 'yay' : 'hmm'}
                  talking={speaking}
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
                  <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm text-ink">
                    {doubt.solution.steps.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                  <p className="rounded-lg bg-primary-50 px-3 py-2 text-sm font-medium text-primary-700">{doubt.solution.answer}</p>
                  <p className="text-xs text-ink-subtle">
                    {doubt.left} doubt{doubt.left === 1 ? '' : 's'} left today. AI answers can be wrong: check with your teacher if unsure.
                  </p>
                </>
              )}

              {doubt.state === 'failed' && (
                <>
                  <p className="text-sm text-ink">{doubt.reason}</p>
                  {doubt.forward?.state === 'choose' && batches.length > 1 && (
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
                  {(doubt.forward?.state === 'sending' || (doubt.forward?.state === 'choose' && batches.length === 1)) && (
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
                <Button variant="secondary" className="self-start" onClick={backToLesson}>
                  Back to the lesson
                </Button>
              )}
            </div>
          )}
          <p className="text-xs text-ink-subtle">Doubts are answered by Google’s Gemini AI; don’t type personal details.</p>
        </CardContent>
      </Card>
    </div>
  );
}
