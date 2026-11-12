'use client';

import { useState, useTransition } from 'react';
import { draftQuiz } from '@/lib/ai-quiz';
import { Input } from '@/components/form';
import { buttonVariants } from '@/components/ui/button';

/** Fills the quiz box (#quiz-questions) with an AI draft the teacher then checks and edits. */
export function AiQuizDraft() {
  const [topic, setTopic] = useState('');
  const [level, setLevel] = useState('');
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const draft = () =>
    start(async () => {
      setError(undefined);
      const r = await draftQuiz(topic, level);
      if (r.error) return setError(r.error);
      const box = document.getElementById('quiz-questions') as HTMLTextAreaElement | null;
      if (box) box.value = r.text!;
    });
  return (
    <div className="flex flex-col gap-2 rounded-md border border-line bg-surface-muted p-3 text-sm">
      <p className="font-medium text-ink">Draft with AI</p>
      <div className="flex flex-wrap items-center gap-2">
        <Input value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={200} placeholder="Topic, e.g. adding fractions" className="min-w-48 flex-1" />
        <Input value={level} onChange={(e) => setLevel(e.target.value)} maxLength={40} placeholder="Class, e.g. 6" className="w-28" />
        <button type="button" onClick={draft} disabled={pending} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
          {pending ? 'Drafting…' : 'Draft 5 questions'}
        </button>
      </div>
      {error && <p className="text-danger">{error}</p>}
      <p className="text-xs text-ink-subtle">Check every question and answer before posting. Only the topic and class are sent to the AI.</p>
    </div>
  );
}
