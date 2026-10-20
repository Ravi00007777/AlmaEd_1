// Student AI class: a short worked solution for a typed doubt, written by Google's Gemini API (free
// tier), which the AI teacher then teaches in the class video: says each step, writes it on the board. The class itself keeps to
// its built-in lessons with recorded voices. Free-tier content may be used by Google to improve
// its products, which the page says under the doubt box.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

// Gemini 3.8 Flash answers first; on the free key it can take 20-90 s or more, so after 15 s (or
// an error, e.g. its daily limit) 3.5 Flash-lite answers instead, in a second or two. Low thinking,
// not minimal (which 3.8 doesn't take), so numbers and formulas get checked.
const MODELS = [
  { model: process.env.GEMINI_MODEL || 'gemini-3.8-flash', waitMs: 15_000 },
  { model: process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite', waitMs: 20_000 },
];
const THINKING = process.env.GEMINI_THINKING || 'low';

const SYSTEM = `You are an IIT-graduate mentor at AlmaEd, an Indian coaching institute, answering a student's doubt
(school, JEE or NEET level) with a short worked solution.

Teach it like a friendly teacher in a live class, in simple words for a school student.
Write 2 to 6 steps. Each step has "say": what you say aloud, one or two short sentences, at most 160 characters;
and "board": what you write on the whiteboard for it, at most 28 characters (a formula, a working line or a
few key words; empty if nothing). Plain text: no markdown, no LaTeX; use symbols like ², √, ×, ÷, →, π, θ, Δ.
Then the final answer in at most 120 characters.
For a concept question, the steps explain the idea and the answer sums it up in one line.
Be correct: check every number, formula and unit.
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
      items: { type: 'object', properties: { say: { type: 'string' }, board: { type: 'string' } }, required: ['say', 'board'] },
    },
    answer: { type: 'string' },
  },
  required: ['off_topic', 'subject', 'title', 'steps', 'answer'],
};

const Reply = z.object({
  off_topic: z.boolean(),
  subject: z.string(),
  title: z.string(),
  steps: z.array(z.object({ say: z.string(), board: z.string() })),
  answer: z.string(),
});

export type SolutionStep = { say: string; board: string };
export type Solution = { subject: string; title: string; steps: SolutionStep[]; answer: string };

/** Shortens at a word boundary with "…", so a long line never ends mid-word. */
export function clip(text: string, max: number) {
  const t = text.trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/** Checks and tidies the model's reply into a solution to show, or null if it isn't usable. */
export function toSolution(raw: unknown): Solution | null {
  const parsed = Reply.safeParse(raw);
  if (!parsed.success || parsed.data.off_topic) return null;
  const steps = parsed.data.steps
    .map((s) => ({ say: clip(s.say, 200), board: clip(s.board, 32) }))
    .filter((s) => s.say)
    .slice(0, 8);
  const answer = clip(parsed.data.answer, 160);
  if (steps.length < 1 || !answer) return null;
  return {
    subject: clip(parsed.data.subject, 20) || 'Your doubt',
    title: clip(parsed.data.title, 48) || 'Your question',
    steps,
    answer,
  };
}

/**
 * Asks Gemini for a solution, the fallback model if the first is slow or fails. Throws if both
 * fail; returns null for an unusable (e.g. off-topic) reply, without asking again.
 */
export async function writeSolution(question: string, apiKey: string): Promise<Solution | null> {
  for (const [i, { model, waitMs }] of MODELS.entries()) {
    try {
      return await ask(question, apiKey, model, waitMs);
    } catch (err) {
      if (i === MODELS.length - 1) throw err;
      console.warn(`[lesson] ${model} failed, trying the fallback:`, err instanceof Error ? err.message : err);
    }
  }
  return null;
}

async function ask(question: string, apiKey: string, model: string, waitMs: number): Promise<Solution | null> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: [{ role: 'user', parts: [{ text: `The student's doubt: ${question}` }] }],
      generationConfig: { responseMimeType: 'application/json', responseJsonSchema: SCHEMA, thinkingConfig: { thinkingLevel: THINKING } },
    }),
    signal: AbortSignal.timeout(waitMs),
  });
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  const text: unknown = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof text !== 'string') return null;
  try {
    return toSolution(JSON.parse(text));
  } catch {
    return null;
  }
}

/**
 * What the AI teacher says for a solution, line by line: the steps, then the answer. Each line
 * carries a token, so /api/lesson/voice speaks only lines this student was actually given (the
 * voice costs money per line) and not any text someone sends it.
 */
export function spokenLines(solution: Solution, studentId: string) {
  return [...solution.steps.map((s) => s.say), `So, ${solution.answer}`].map((text) => ({ text, token: voiceToken(text, studentId) }));
}

export function voiceToken(text: string, studentId: string) {
  return createHmac('sha256', process.env.NEXTAUTH_SECRET ?? '').update(`voice|${studentId}|${text}`).digest('hex');
}

export function validVoiceToken(text: string, studentId: string, token: string) {
  const want = Buffer.from(voiceToken(text, studentId), 'hex');
  const got = Buffer.from(token, 'hex');
  return got.length === want.length && timingSafeEqual(got, want);
}
