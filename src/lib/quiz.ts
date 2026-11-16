// Quizzes: the teacher types questions as text, one block each:
//   Q: What is 1/2 + 1/4?
//   - 1/4
//   * 3/4      (the star marks the right option)
//   - 2/6
export type Question = { prompt: string; options: string[]; answer: number };
export const MAX_QUESTIONS = 50;

export function parseQuiz(text: string): { questions: Question[] } | { error: string } {
  const questions: Question[] = [];
  let q: { prompt: string; options: string[]; answers: number[] } | null = null;
  const close = () => {
    if (!q) return null;
    const n = questions.length + 1;
    if (q.options.length < 2) return `Question ${n} needs at least 2 options.`;
    if (q.answers.length !== 1) return `Question ${n} needs exactly one right option, marked with *.`;
    questions.push({ prompt: q.prompt, options: q.options, answer: q.answers[0] });
    return null;
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = /^(Q:|[-*])\s*(.*)$/i.exec(line);
    if (!m || !m[2]) return { error: `Can’t read this line: “${line.slice(0, 60)}”. Start questions with Q: and options with - or *.` };
    if (m[1].toUpperCase() === 'Q:') {
      const err = close();
      if (err) return { error: err };
      q = { prompt: m[2].slice(0, 500), options: [], answers: [] };
    } else {
      if (!q) return { error: 'Start with a question line (Q: ...) before its options.' };
      if (m[1] === '*') q.answers.push(q.options.length);
      q.options.push(m[2].slice(0, 200));
    }
  }
  const err = close();
  if (err) return { error: err };
  if (questions.length === 0) return { error: 'Add at least one question.' };
  if (questions.length > MAX_QUESTIONS) return { error: `At most ${MAX_QUESTIONS} questions.` };
  return { questions };
}

// Right answers out of the questions; a missing or out-of-range answer is wrong.
export const score = (questions: Question[], answers: number[]) => questions.filter((q, i) => answers[i] === q.answer).length;

/** A question back as quiz text (the format parseQuiz reads), to reuse it in a new quiz. */
export const questionText = (q: Question) => [`Q: ${q.prompt}`, ...q.options.map((o, i) => `${i === q.answer ? '*' : '-'} ${o}`)].join('\n');

/** For each question, the % of attempts that got it right (null when nobody has attempted). */
export const rightShare = (questions: Question[], attempts: { answers: number[] }[]) =>
  questions.map((q, i) => (attempts.length ? Math.round((100 * attempts.filter((a) => a.answers[i] === q.answer).length) / attempts.length) : null));
