'use client';
// AI general classes: the answer boxes, tablet sized: a whole number, a fraction (top over bottom), or
// a mixed number (whole and fraction). Gives the answer as text: "3", "3/4", "1 3/4".
import { useState } from 'react';

const box = 'h-16 w-20 rounded-xl border-2 border-slate-300 bg-white text-center text-3xl font-bold text-slate-900 focus:border-blue-500 focus:outline-none';
const digits = (v: string) => v.replace(/\D/g, '').slice(0, 3);

export function AnswerInput({ onSubmit, disabled }: { onSubmit: (answer: string) => void; disabled?: boolean }) {
  const [mixed, setMixed] = useState(false);
  const [whole, setWhole] = useState('');
  const [top, setTop] = useState('');
  const [bottom, setBottom] = useState('');
  const answer = mixed ? (whole && top && bottom ? `${whole} ${top}/${bottom}` : '') : top && bottom ? `${top}/${bottom}` : top && !bottom ? top : '';
  const submit = () => {
    if (!answer || disabled) return;
    onSubmit(answer);
  };
  const field = (value: string, set: (v: string) => void, label: string) => (
    <input inputMode="numeric" pattern="[0-9]*" aria-label={label} value={value} onChange={(e) => set(digits(e.target.value))} onKeyDown={(e) => e.key === 'Enter' && submit()} className={box} disabled={disabled} />
  );
  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="flex items-center gap-3">
        {mixed && field(whole, setWhole, 'Whole number')}
        <div className="flex flex-col items-center gap-1">
          {field(top, setTop, 'Top number (numerator)')}
          <div className="h-1 w-20 rounded bg-slate-800" />
          {field(bottom, setBottom, 'Bottom number (denominator)')}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <button type="button" onClick={submit} disabled={!answer || disabled} className="min-h-[56px] rounded-xl bg-blue-600 px-6 text-xl font-semibold text-white disabled:opacity-40">
          Check my answer
        </button>
        <button type="button" onClick={() => setMixed((m) => !m)} className="min-h-[48px] rounded-xl border-2 border-slate-300 px-4 text-slate-700" disabled={disabled}>
          {mixed ? 'Just a fraction' : 'Mixed number'}
        </button>
        <p className="text-xs text-slate-500">A whole number: fill only the top box.</p>
      </div>
    </div>
  );
}
