'use client';
// AI general classes: a practice question with the hint ladder (the server decides every step:
// /api/ai-class/practice). "Try first": the Hint button waits a little (longer as mastery grows), Show
// me appears once the child has tried or seen every hint, and the answer and solution only arrive
// from the server once solved or revealed.
import { useEffect, useState } from 'react';
import type { Feedback, PracticeView } from '@/lib/ai-classes/practice';
import type { SceneCommand } from '@/lib/ai-classes/scene';
import { clipId } from '@/lib/ai-classes/lesson';
import { AnswerInput } from './answer-input';
import { RoughWork } from './rough-work';

export async function practiceCall(body: object): Promise<{ view: PracticeView; feedback?: Feedback | null; remedialBeat?: string | null } | null> {
  const res = await fetch('/api/ai-class/practice', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
  return res?.ok ? res.json() : null;
}

export function PracticePanel({
  view,
  onView,
  say,
  onScene,
  onDone,
}: {
  view: PracticeView;
  onView: (v: PracticeView) => void;
  // Plays a narration clip (by id).
  say: (clip: string) => Promise<unknown>;
  onScene: (scene: SceneCommand[]) => void;
  onDone: (v: PracticeView) => void;
}) {
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [busy, setBusy] = useState(false);
  const [hintReady, setHintReady] = useState(view.hintDelayMs === 0);
  const done = view.solved || view.revealed;

  useEffect(() => {
    setFeedback(null);
    setHintReady(view.hintDelayMs === 0);
    if (view.hintDelayMs === 0) return;
    const t = setTimeout(() => setHintReady(true), view.hintDelayMs);
    return () => clearTimeout(t);
  }, [view.attemptId, view.hintDelayMs]);

  // A new hint level: show its picture and say it.
  const showLevel = async (before: PracticeView, after: PracticeView) => {
    if (after.revealed && !before.revealed) {
      await say(clipId.line('reveal'));
      if (after.solution) await say(after.solution.clip);
      return;
    }
    const hint = after.level > before.level ? after.hints[after.level - 1] : undefined;
    if (hint?.scene) onScene(hint.scene as SceneCommand[]);
    if (hint) await say(hint.clip);
  };

  const call = async (body: object) => {
    if (busy) return;
    setBusy(true);
    const r = await practiceCall({ attemptId: view.attemptId, ...body });
    setBusy(false);
    if (!r) return;
    const before = view;
    onView(r.view);
    if (r.feedback !== undefined) setFeedback(r.feedback);
    if (r.feedback?.correct) await say(clipId.line('correct'));
    else if (r.feedback?.misconception) await say(r.feedback.misconception.clip);
    else if (r.feedback) await say(clipId.line('notQuite'));
    await showLevel(before, r.view);
  };

  return (
    <div className="flex flex-col gap-4 rounded-2xl border-2 border-amber-300 bg-amber-50 p-4">
      <p className="text-xl font-semibold leading-snug text-slate-900">{view.prompt}</p>

      {view.hints.length > 0 && (
        <ol className="space-y-1">
          {view.hints.map((h) => (
            <li key={h.level} className="rounded-lg bg-white px-3 py-2 text-slate-700">
              <span className="font-semibold text-amber-700">Hint {h.level}: </span>
              {h.text}
            </li>
          ))}
        </ol>
      )}

      {feedback && !feedback.correct && (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-slate-800" aria-live="polite">
          {feedback.misconception?.hint ?? 'Not quite. Have another go.'}
        </p>
      )}

      {done ? (
        <div className="space-y-3" aria-live="polite">
          {view.solved ? <p className="text-2xl font-bold text-green-700">Yes! {view.answer} is right.</p> : <p className="text-lg text-slate-800">{view.solution?.text}</p>}
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => onDone(view)} className="min-h-[56px] rounded-xl bg-blue-600 px-6 text-xl font-semibold text-white">
              Continue
            </button>
            {view.revealed && (
              <button type="button" onClick={() => call({ action: 'similar' }).then(() => say(clipId.line('similar')))} className="min-h-[56px] rounded-xl border-2 border-blue-600 px-6 text-xl font-semibold text-blue-700">
                Try a similar one
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          <AnswerInput key={view.attemptId + view.attempts} onSubmit={(answer) => call({ action: 'answer', answer })} disabled={busy} />
          <div className="flex flex-wrap gap-3">
            {view.level < 3 && (
              <button type="button" onClick={() => call({ action: 'hint' })} disabled={busy || !hintReady} className="min-h-[52px] rounded-xl border-2 border-amber-400 bg-white px-5 font-semibold text-amber-800 disabled:opacity-40">
                {hintReady ? 'Hint' : 'Try first…'}
              </button>
            )}
            {view.canShowMe && (
              <button type="button" onClick={() => call({ action: 'showMe' })} disabled={busy} className="min-h-[52px] rounded-xl border-2 border-slate-300 bg-white px-5 font-semibold text-slate-700">
                Show me
              </button>
            )}
          </div>
          <RoughWork key={view.attemptId} />
        </>
      )}
    </div>
  );
}
