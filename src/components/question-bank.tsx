'use client';

import { useState } from 'react';
import { Input } from '@/components/form';
import { buttonVariants } from '@/components/ui/button';

type Banked = { text: string; prompt: string; from: string };

/** The teacher's questions from earlier quizzes: search, tick, and add them to the quiz box (#quiz-questions). */
export function QuestionBank({ questions }: { questions: Banked[] }) {
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = questions.filter((q) => words.every((w) => `${q.text} ${q.from}`.toLowerCase().includes(w))).slice(0, 100);
  const add = () => {
    const box = document.getElementById('quiz-questions') as HTMLTextAreaElement | null;
    if (!box) return;
    const text = questions.filter((q) => picked.has(q.text)).map((q) => q.text);
    box.value = [box.value.trim(), ...text].filter(Boolean).join('\n\n');
    setPicked(new Set());
  };
  if (!questions.length) return null;
  return (
    <details className="rounded-md border border-line bg-surface-muted p-3 text-sm">
      <summary className="cursor-pointer font-medium text-ink">Question bank ({questions.length} from your earlier quizzes)</summary>
      <div className="mt-3 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search questions or quiz titles" className="min-w-48 flex-1" />
          <button type="button" onClick={add} disabled={!picked.size} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            Add {picked.size || ''} to the quiz
          </button>
        </div>
        <ul className="flex max-h-72 flex-col divide-y divide-line overflow-y-auto">
          {shown.map((q) => (
            <li key={q.text}>
              <label className="flex items-start gap-2 py-1.5">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={picked.has(q.text)}
                  onChange={(e) => setPicked((s) => { const n = new Set(s); if (e.target.checked) n.add(q.text); else n.delete(q.text); return n; })}
                />
                <span>
                  <span className="text-ink">{q.prompt}</span> <span className="text-xs text-ink-subtle">· {q.from}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
