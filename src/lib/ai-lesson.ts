// Home page: a short lesson for a typed doubt, written by Google's Gemini API (free tier) and
// played by the cartoon class (src/components/landing/video-call.tsx). Free-tier content may be
// used by Google to improve its products, which the page says under the doubt box.
import { z } from 'zod';
import type { Lesson } from '@/components/landing/lessons';

// Flash-lite at low thinking answers in a second or two (gemini-3.8-flash took 12-30 s); the low
// level, not minimal, so numbers and formulas get checked.
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const THINKING = process.env.GEMINI_THINKING || 'low';

const SYSTEM = `You write the script for a tiny animated 1-on-1 class at AlmaEd, an Indian coaching institute.
A friendly mentor (an IIT graduate) helps one student (school, JEE or NEET level) with the student's doubt.

Write 5 to 7 steps. The mentor speaks first and last; the student speaks in between, asking or trying an answer.
Exactly one student step, near the end, is the "aha" moment where it clicks (aha: true); every other step has aha: false.
Captions: plain spoken English, at most 90 characters, no markdown, no LaTeX. Use symbols like ², √, ×, ÷, →, π, θ, Δ.
Whiteboard: at least 3 steps add one short line (at most 30 characters): the key formula, a working step or the result.
Use "" for a step with no whiteboard line. Be correct: check every number and formula.
Teach the idea; for a homework-style question, guide toward the answer in steps.
Only academic topics. If the text is not a study question, or is unsafe or inappropriate for a student,
set off_topic to true and return no steps. Never ask for or mention personal details.`;

const SCHEMA = {
  type: 'object',
  properties: {
    off_topic: { type: 'boolean' },
    subject: { type: 'string', description: 'One word, e.g. Physics, Maths, Chemistry, Biology' },
    title: { type: 'string', description: 'The topic, at most 40 characters' },
    steps: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          who: { type: 'string', enum: ['mentor', 'student'] },
          text: { type: 'string' },
          board: { type: 'string' },
          aha: { type: 'boolean' },
        },
        required: ['who', 'text', 'board', 'aha'],
      },
    },
  },
  required: ['off_topic', 'subject', 'title', 'steps'],
};

const Reply = z.object({
  off_topic: z.boolean(),
  subject: z.string(),
  title: z.string(),
  steps: z.array(z.object({ who: z.enum(['mentor', 'student']), text: z.string(), board: z.string(), aha: z.boolean() })),
});

/** Shortens at a word boundary with "…", so a long line never ends mid-word. */
export function clip(text: string, max: number) {
  const t = text.trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/** Checks and tidies the model's reply into a playable lesson, or null if it isn't usable. */
export function toLesson(raw: unknown, question: string): Lesson | null {
  const parsed = Reply.safeParse(raw);
  if (!parsed.success || parsed.data.off_topic) return null;
  const steps = parsed.data.steps
    .map((s) => ({ who: s.who, text: clip(s.text, 140), board: clip(s.board, 34) || undefined, aha: s.aha }))
    .filter((s) => s.text)
    .slice(0, 8);
  if (steps.length < 3) return null;
  return {
    key: `ai:${question}`,
    chip: '',
    subject: parsed.data.subject.trim().slice(0, 20) || 'Your doubt',
    title: parsed.data.title.trim().slice(0, 40) || 'Your question',
    keywords: /$^/,
    steps,
  };
}

/** Asks Gemini for a lesson. Throws on HTTP or network errors; returns null for an unusable reply. */
export async function writeLesson(question: string, apiKey: string): Promise<Lesson | null> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: [{ role: 'user', parts: [{ text: `The student's doubt: ${question}` }] }],
      generationConfig: { responseMimeType: 'application/json', responseJsonSchema: SCHEMA, thinkingConfig: { thinkingLevel: THINKING } },
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  const text: unknown = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof text !== 'string') return null;
  try {
    return toLesson(JSON.parse(text), question);
  } catch {
    return null;
  }
}
