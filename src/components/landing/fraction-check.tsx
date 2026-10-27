'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { cn } from '@/components/ui/cn';
import { checkIn, type CheckKind } from '@/lib/fraction-check';
import type { Lang } from '@/lib/lang';

// The check's own words, in the class's language.
const WORDS: Record<Lang, Record<string, string>> = {
  en: { before: 'Before we start', after: 'After the class', titlePre: 'A quick check: 5 questions', titlePost: 'Show what you learned: 5 questions', skip: 'Skip the check and start the class', checking: 'Checking your answers…', thanks: 'Thanks! Now let us learn fractions together.', went: 'You went from {a}/5 to {b}/5. Super progress!', had: 'Before the class you had {a}/5. Well done for finishing the class!', done: 'Well done for finishing the class!', start: 'Start the class', finish: 'Finish' },
  hi: { before: 'शुरू करने से पहले', after: 'क्लास के बाद', titlePre: 'एक छोटा टेस्ट: 5 सवाल', titlePost: 'दिखाओ तुमने क्या सीखा: 5 सवाल', skip: 'टेस्ट छोड़ो और क्लास शुरू करो', checking: 'तुम्हारे जवाब देख रही हूँ…', thanks: 'धन्यवाद! अब साथ मिलकर भिन्न सीखते हैं।', went: 'तुम {a}/5 से {b}/5 पर पहुँचे। बहुत बढ़िया!', had: 'क्लास से पहले तुम्हारे {a}/5 थे। क्लास पूरी करने के लिए शाबाश!', done: 'क्लास पूरी करने के लिए शाबाश!', start: 'क्लास शुरू करो', finish: 'पूरा हुआ' },
  hinglish: { before: 'Shuru karne se pehle', after: 'Class ke baad', titlePre: 'Ek quick check: 5 sawaal', titlePost: 'Dikhao tumne kya seekha: 5 sawaal', skip: 'Check skip karo aur class shuru karo', checking: 'Tumhare answers check kar rahi hoon…', thanks: 'Thanks! Ab saath mein fractions seekhte hain.', went: 'Tum {a}/5 se {b}/5 par pahunch gaye. Super progress!', had: 'Class se pehle tumhare {a}/5 the. Class poori karne ke liye shabaash!', done: 'Class poori karne ke liye shabaash!', start: 'Class shuru karo', finish: 'Finish' },
};

// The before-and-after check in the Fractions class: one question at a time, big buttons, no right
// or wrong shown while answering (it measures, it doesn't teach). `onSubmit` saves the picks and
// returns the score; the end card shows it, and after the class, the change from before.
export function FractionCheck({
  kind,
  before,
  onSubmit,
  onDone,
  onSkip,
  lang = 'en',
}: {
  kind: CheckKind;
  before?: number;
  onSubmit: (picks: number[]) => Promise<number | null>;
  onDone: (score: number | null) => void;
  onSkip?: () => void;
  lang?: Lang;
}) {
  const questions = checkIn(kind, lang);
  const w = WORDS[lang];
  const [picks, setPicks] = useState<number[]>([]);
  const [score, setScore] = useState<number | null | undefined>(undefined);
  const q = questions[picks.length];

  const pick = async (i: number) => {
    const next = [...picks, i];
    setPicks(next);
    if (next.length === questions.length) setScore(await onSubmit(next).catch(() => null));
  };

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary-600">{kind === 'pre' ? w.before : w.after}</p>
          <p className="text-lg font-semibold text-ink">{kind === 'pre' ? w.titlePre : w.titlePost}</p>
        </div>
        {q && (
          <div className="flex gap-1" aria-label={`Question ${picks.length + 1} of ${questions.length}`}>
            {questions.map((_, i) => (
              <span key={i} className={cn('h-2 w-6 rounded-full', i < picks.length ? 'bg-primary-600' : i === picks.length ? 'bg-primary-300' : 'bg-line')} />
            ))}
          </div>
        )}
      </div>

      <AnimatePresence mode="wait">
        {q ? (
          <motion.div key={q.id} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="flex flex-col gap-3">
            <p className="text-xl font-semibold leading-snug text-ink">{q.question}</p>
            <div className="grid gap-2 sm:grid-cols-3">
              {q.options.map((o, i) => (
                <button key={o} type="button" onClick={() => pick(i)} className="min-h-[56px] rounded-xl border-2 border-line-strong bg-surface px-4 text-lg font-semibold text-ink hover:border-primary-600 active:scale-95">
                  {o}
                </button>
              ))}
            </div>
            {kind === 'pre' && picks.length === 0 && onSkip && (
              <button type="button" onClick={onSkip} className="self-start text-sm font-medium text-ink-muted underline-offset-2 hover:underline">
                {w.skip}
              </button>
            )}
          </motion.div>
        ) : (
          <motion.div key="done" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center gap-3 py-4 text-center">
            {score === undefined ? (
              <p className="text-ink-muted">{w.checking}</p>
            ) : (
              <>
                <p className="text-4xl font-black text-primary-700">{score ?? '–'}/5</p>
                <p className="text-ink">
                  {kind === 'pre'
                    ? w.thanks
                    : before !== undefined && score !== null
                      ? (score > before ? w.went : w.had).replace('{a}', String(before)).replace('{b}', String(score))
                      : w.done}
                </p>
                <button type="button" onClick={() => onDone(score ?? null)} className="min-h-[48px] rounded-xl bg-primary-600 px-6 font-semibold text-white">
                  {kind === 'pre' ? w.start : w.finish}
                </button>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
