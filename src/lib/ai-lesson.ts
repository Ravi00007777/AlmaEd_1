// Student AI class: a doubt's answer, written by Google's Gemini API (free tier) as the teacher
// explaining it to the real student in the class video (src/lib/doubt-discussion.ts): the
// whiteboard, pictures, and a quick quiz the student answers. The class itself keeps
// to its built-in lessons with recorded voices. Free-tier content may be used by Google to improve
// its products, which the page says under the doubt box.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import type { Pic } from '@/components/landing/lessons';
import { discussion, type Solution, type SolutionQuiz, type SolutionStep } from './doubt-discussion';

// Students should have an answer within about 5 s, so the fastest model answers first: 3.5
// Flash-lite, in 1-3 s. Each model has its own free daily limit, so when one runs out (429, answered
// at once) or is slow, the next one answers: more free answers in all. 3.8 and 3.7 Flash take 15-90 s
// on the free key, so they aren't used. Low thinking, not minimal, so numbers and formulas get checked.
// GEMINI_MODEL replaces the first; GEMINI_FALLBACK_MODELS (comma-separated) the rest.
const MODELS = [
  { model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite', waitMs: 8_000 },
  ...(process.env.GEMINI_FALLBACK_MODELS || 'gemini-3.5-flash,gemini-3.6-flash')
    .split(',')
    .map((m) => ({ model: m.trim(), waitMs: 10_000 })),
];
const THINKING = process.env.GEMINI_THINKING || 'low';

// The only chapter the AI class teaches for now: doubts about anything else are refused (off_topic).
const CHAPTER = 'fractions (Class 5 maths)';
// How NCERT Maths Mela (Class 5) chapter 2, Fractions, teaches it (our summary), so answers use the
// same ideas and examples as the student's book. FRACTIONS_CLASS in lessons.ts is the lesson.
const NCERT = `The student's book is NCERT Maths Mela, Class 5, chapter 2 "Fractions". It teaches:
- Two fractions can only be compared when they are of the same whole (1/3 of a big chocolate can be more than 1/2 of a small one).
- Shading fractions of a grid (1/8, 1/6, 1/12) and finding 1/3 in them.
- Equivalent fractions: the same part of a whole with different names. With a fraction kit, two 1/4 pieces cover a 1/2 piece;
  how many 1/6 make 1/3, how many 1/8 make 1/4 or 1/2, how many 1/12 make 1/2, 1/3, 1/4, 1/6; making a whole from different pieces.
  Cutting every part into more equal parts: 1/3 = 2/6 = 3/9 = 4/12, 2/5 = 4/10; multiply the top and bottom by the same number.
- Comparing with the same denominator (sharing a chikki: 2/3 > 1/3, more pieces of the same size) and with the same numerator
  (4/5 of a paratha > 4/6: a 1/5 piece is bigger than a 1/6 piece), using the signs < and >.
- Fractions greater than 1: parathas cut into halves or fourths; 5 halves = 5/2 = 2 1/2 parathas, 9 fourths = 9/4 = 2 1/4, 4/3 of a
  pizza = 1 1/3; counting jumps on a number line; a fraction is more than 1 when its top is bigger than its bottom.
- Comparing with 1 as a reference (7/8 < 1 < 8/6) and with 1/2 as a reference (4/8 = 3/6 = 1/2, so 5/8 > 3/6; a fraction is
  less than half when its top is less than half its bottom).
Use these ideas and everyday Indian examples (parathas, chikki, chocolate, pizza, sweets) where they fit. Other fraction
doubts (adding, a fraction of a number, simplest form, and so on) are fine too: answer them simply, for a Class 5 student.`;

const SYSTEM = `You are an IIT-graduate mentor at AlmaEd, an Indian coaching institute, answering a student's doubt
(school, JEE or NEET level) in a live 1-on-1 video class.

Only the teacher speaks: write the answer as the teacher explaining it to the student, who is the real student in
the call, in simple words for a school student, with everyday examples. 3 to 7 steps, each building on the last; the
teacher may ask the student a short question ("Do you see why?") and then answer it. Never write the student's lines
or speak for the student. Each step has "say": the words spoken, one or two short sentences, at most 160 characters; and "board": what the teacher writes on the whiteboard for it, at most 28 characters (a formula, a
working line or a few key words; empty if nothing). Plain text: no markdown, no LaTeX; use symbols like ², √, ×,
÷, →, π, θ, Δ.
Where a picture helps with fractions, parts of a whole or sharing, add "pics" to a step: up to 2 pictures, each
{"shaded","parts"} for a pizza cut into "parts" equal slices with "shaded" coloured (parts 1 to 12), or with
"sweets" too for that many sweets shared into "parts" equal groups with "shaded" groups coloured (at most 24
sweets). Otherwise leave pics out.
Then the final answer in at most 120 characters (for a concept question, the idea in one line; for a sum, the
result itself, simplified, e.g. "3/4 ÷ 1/2 = 3/2 = 1 1/2").
Teach it the way this class does: pizza slices and shared sweets, "top number" and "bottom number" next to
numerator and denominator, the simplest form at the end, and never adding the bottom numbers.
Then a quiz to check the student understood: "question" (at most 100 characters), 3 short "options" (at most 14
characters each, all different), "answer" (the index of the right option, 0 to 2) and a "hint" for a wrong
answer that helps without giving the answer away (at most 120 characters).
Be correct: check every number, formula and unit.
${NCERT}
This class covers only ${CHAPTER}. If the text is not a question about that chapter, or is unsafe or
inappropriate for a student, set off_topic to true and return no steps. Never ask for or mention personal details.`;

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
          say: { type: 'string' },
          board: { type: 'string' },
          pics: {
            type: 'array',
            items: {
              type: 'object',
              properties: { shaded: { type: 'integer' }, parts: { type: 'integer' }, sweets: { type: 'integer' } },
              required: ['shaded', 'parts'],
            },
          },
        },
        required: ['say', 'board'],
      },
    },
    answer: { type: 'string' },
    quiz: {
      type: 'object',
      properties: { question: { type: 'string' }, options: { type: 'array', items: { type: 'string' } }, answer: { type: 'integer' }, hint: { type: 'string' } },
      required: ['question', 'options', 'answer', 'hint'],
    },
  },
  required: ['off_topic', 'subject', 'title', 'steps', 'answer'],
};

const Reply = z.object({
  off_topic: z.boolean(),
  subject: z.string(),
  title: z.string(),
  steps: z.array(
    z.object({
      say: z.string(),
      board: z.string().catch(''),
      pics: z.array(z.object({ shaded: z.number().int(), parts: z.number().int(), sweets: z.number().int().optional() })).optional().catch(undefined),
    }),
  ),
  answer: z.string(),
  quiz: z.object({ question: z.string(), options: z.array(z.string()), answer: z.number().int(), hint: z.string() }).optional().catch(undefined),
});

export type { Solution, SolutionQuiz, SolutionStep } from './doubt-discussion';

// Pictures the board can draw (see Pic in lessons.ts); anything else is dropped.
const drawable = (p: Pic) =>
  p.parts >= 1 && p.parts <= 12 && p.shaded >= 0 && (p.sweets ? p.sweets <= 24 && p.sweets % p.parts === 0 && p.shaded <= p.parts : p.shaded <= p.parts * 3); // up to 3 pizzas (five halves)

// A quiz the class can ask: 2 to 4 different short options and a real right one.
function toQuiz(q: z.infer<typeof Reply>['quiz']): SolutionQuiz | undefined {
  if (!q) return undefined;
  const options = q.options.map((o) => clip(o, 18)).filter(Boolean);
  const question = clip(q.question, 120);
  const hint = clip(q.hint, 160);
  if (options.length < 2 || options.length > 4 || new Set(options).size !== options.length) return undefined;
  if (q.answer < 0 || q.answer >= options.length || !question || !hint) return undefined;
  return { question, options, answer: q.answer, hint };
}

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
    .map((s): SolutionStep => {
      const pics = s.pics?.filter(drawable).slice(0, 2);
      return { who: 'mentor', say: clip(s.say, 200), board: clip(s.board, 30), ...(pics?.length ? { pics } : {}) };
    })
    .filter((s) => s.say)
    .slice(0, 10);
  const answer = clip(parsed.data.answer, 160);
  if (steps.length < 1 || !answer) return null;
  return {
    subject: clip(parsed.data.subject, 20) || 'Your doubt',
    title: clip(parsed.data.title, 48) || 'Your question',
    steps,
    answer,
    quiz: toQuiz(parsed.data.quiz),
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
  return discussion(solution).map(({ who, text }) => ({ who, text, token: voiceToken(text, studentId, who) }));
}

export function voiceToken(text: string, studentId: string, who: 'mentor' | 'student' = 'mentor') {
  return createHmac('sha256', process.env.NEXTAUTH_SECRET ?? '').update(`voice|${studentId}|${who}|${text}`).digest('hex');
}

export function validVoiceToken(text: string, studentId: string, token: string, who: 'mentor' | 'student' = 'mentor') {
  const want = Buffer.from(voiceToken(text, studentId, who), 'hex');
  const got = Buffer.from(token, 'hex');
  return got.length === want.length && timingSafeEqual(got, want);
}
