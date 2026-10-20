// A doubt's answer as a little class: the teacher explains it to the student (whiteboard, pictures)
// and it ends with a quick quiz. (Older answers also had cartoon student lines; now only the teacher speaks.) Shared by the server (which voices
// the lines, src/lib/ai-lesson.ts) and the AI class page (which plays them in the video), so both
// list the same lines in the same order. No server-only imports here.
import type { Pic, Step } from '@/components/landing/lessons';

export type SolutionStep = { who: 'mentor' | 'student'; say: string; board: string; pics?: Pic[] };
export type SolutionQuiz = { question: string; options: string[]; answer: number; hint: string };
export type Solution = { subject: string; title: string; steps: SolutionStep[]; answer: string; quiz?: SolutionQuiz };

/** The discussion's lines after the student's question: the steps, the answer, then the quiz. */
export function discussion(solution: Solution): Step[] {
  const lines: Step[] = [
    ...solution.steps.map((s) => ({ who: s.who, text: s.say, board: s.board || undefined, pics: s.pics })),
    // "So, a fraction is…" (not "So, A fraction"); names and formulas ("So, Newton's…", "So, F = ma") keep capitals.
    { who: 'mentor', text: `So, ${solution.answer.replace(/^(A|An|The|It|Its|This|That|These|They|We|You|When|If|In|To|For|Each|Every)\b/, (w) => w.toLowerCase())}`, aha: true },
  ];
  const q = solution.quiz;
  if (q) lines.push({ who: 'mentor', text: `Your turn! ${q.question}`, board: 'Your turn!', quiz: { options: q.options, answer: q.answer, hint: q.hint } });
  return lines;
}
