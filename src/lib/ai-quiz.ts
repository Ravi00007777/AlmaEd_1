'use server';

import { auth } from '@/lib/auth';
import { askJson } from '@/lib/ai-json';

type Draft = { questions: { prompt: string; options: string[]; answer: number }[] };
const SCHEMA = {
  type: 'object',
  properties: {
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: { prompt: { type: 'string' }, options: { type: 'array', items: { type: 'string' } }, answer: { type: 'integer' } },
        required: ['prompt', 'options', 'answer'],
      },
    },
  },
  required: ['questions'],
};

/** Teacher → Quizzes: five multiple-choice questions on a topic, in the quiz text format, to edit before posting. */
export async function draftQuiz(topic: string, level: string): Promise<{ text?: string; error?: string }> {
  if ((await auth())?.user.role !== 'TEACHER') return { error: 'Not authorized.' };
  const t = topic.trim().slice(0, 200);
  if (t.length < 3) return { error: 'Type a topic first.' };
  const d = await askJson<Draft>(
    'You write short multiple-choice quizzes for Indian school students. Each question has 4 options and exactly one right answer. Keep the wording simple and the maths exact. Use plain text (no LaTeX).',
    `Topic: ${t}\nClass/grade: ${level.trim().slice(0, 40) || 'not given'}\nWrite 5 questions. "answer" is the 0-based index of the right option.`,
    SCHEMA,
  );
  const qs = d?.questions?.filter((q) => q.prompt && q.options?.length >= 2 && q.answer >= 0 && q.answer < q.options.length).slice(0, 10);
  if (!qs?.length) return { error: 'The AI didn’t answer. Try again in a minute.' };
  const line = (s: string) => s.replace(/\s+/g, ' ').trim();
  return { text: qs.map((q) => [`Q: ${line(q.prompt)}`, ...q.options.map((o, i) => `${i === q.answer ? '*' : '-'} ${line(o)}`)].join('\n')).join('\n\n') };
}
