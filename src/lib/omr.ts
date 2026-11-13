// OMR tests: the question paper is a link (PDF / Drive); the teacher types the answer key in order
// and students fill a bubble sheet against a timer.

export type KeyItem = { kind: 'one' | 'many' | 'number'; answer: string }; // "B", "AC", "12.5"
export const OPTIONS = ['A', 'B', 'C', 'D'] as const;
export const GRACE_MS = 2 * 60_000; // a submit this late after the timer still counts; later ones are marked late

/** "A C BD 12.5" (spaces, commas or new lines) → the key: one letter, several letters, or a number. */
export function parseKey(text: string): { key: KeyItem[] } | { error: string } {
  const parts = text.toUpperCase().split(/[\s,;]+/).filter(Boolean);
  if (parts.length === 0) return { error: 'Type the answer key, one answer per question.' };
  if (parts.length > 200) return { error: 'At most 200 questions.' };
  const key: KeyItem[] = [];
  for (const [i, p] of parts.entries()) {
    if (/^-?\d+(\.\d+)?$/.test(p)) key.push({ kind: 'number', answer: p });
    else if (/^[A-D]+$/.test(p) && new Set(p).size === p.length) key.push({ kind: p.length === 1 ? 'one' : 'many', answer: [...p].sort().join('') });
    else return { error: `Question ${i + 1}: “${p}” isn’t A–D letters or a number.` };
  }
  return { key };
}

/** Marks: right +plus; wrong −minus (number answers lose nothing, as in JEE); blank 0. */
export function scoreOmr(key: KeyItem[], answers: string[], plus: number, minus: number) {
  let score = 0;
  const right = key.map((k, i) => {
    const a = (answers[i] ?? '').trim().toUpperCase();
    if (!a) return null;
    const ok = k.kind === 'number' ? Math.abs(Number(a) - Number(k.answer)) < 0.01 : [...a].sort().join('') === k.answer;
    score += ok ? plus : k.kind === 'number' ? 0 : -minus;
    return ok;
  });
  return { score, total: key.length * plus, right };
}
