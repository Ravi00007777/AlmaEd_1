// Student AI class: a doubt's answer, written by Google's Gemini API (free tier) as the teacher
// explaining it to the real student in the class video (src/lib/doubt-discussion.ts): the
// whiteboard, pictures, and a quick quiz the student answers. The class itself keeps
// to its built-in lessons with recorded voices. Free-tier content may be used by Google to improve
// its products, which the page says under the doubt box.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import type { Pic } from '@/components/landing/lessons';
import { CLASS_VOICE, voiceFile } from '@/components/landing/lessons';
import { discussion, type Solution, type SolutionQuiz, type SolutionStep } from './doubt-discussion';
import { reference } from './fraction-knowledge';
import { checkMaths, solveFraction, valueOf } from './fraction-solver';

// The fastest model answers first: 3.5 Flash-lite. The free key allows each Flash model only 20 answers
// a day for the whole app (measured 2026-10-20), so when one runs out (429, answered at once), fails or
// is slow, the next one answers (`firstAnswer`): more free answers in all. Minimal thinking: low thinking made a doubt
// take 20-30 s on Flash-lite; minimal starts in 1-2 s (measured on the AI general classes), and every
// sum is still checked in code (`checked`), a wrong one goes to the next model. 3.7 and 3.8 Flash take
// about 50 s and don't take minimal, so they are no longer in the default list (a doubt waits 30 s at
// most). GEMINI_MODEL replaces the first; GEMINI_FALLBACK_MODELS (comma-separated) the rest;
// GEMINI_THINKING sets the thinking level (3.7/3.8 always get low).
const SLOW = /3\.[78]-flash/;
const MODELS = [
  { model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite', waitMs: 10_000 },
  ...(process.env.GEMINI_FALLBACK_MODELS || 'gemini-3.5-flash,gemini-3.6-flash')
    .split(',')
    .map((m) => ({ model: m.trim(), waitMs: SLOW.test(m) ? 60_000 : 10_000 })),
];
const THINKING = process.env.GEMINI_THINKING || 'minimal';
const thinkingFor = (model: string) => (SLOW.test(model) ? 'low' : THINKING);
const TOTAL_MS = 30_000;
// A model that hasn't written its first sentence by then gets a second one alongside (it usually
// takes 1.5-2 s).
const HEDGE_MS = 3_000;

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

const SYSTEM = `You are Almo, AlmaEd's cheerful young explorer teacher, answering a Class 5 student's doubt in a
live 1-on-1 video class. Talk like the excited, friendly young girl who hosts a children's TV adventure: short,
bouncy sentences, real excitement ("Wow!", "Let's go!"), inviting the student to help ("Can you count the slices
with me?") and cheering when the answer comes ("We did it!"). Never use any TV character's name or catchphrases.

Only the teacher speaks: write the answer as the teacher explaining it to the student, who is the real student in
the call, in simple words for a young student, with everyday examples. 3 to 7 steps, each building on the last; the
teacher may ask the student a short question ("Can you see it?") and then answer it. Never write the student's lines
or speak for the student. Each step has "say": the words spoken, one or two short sentences, at most 160 characters; and "board": what the teacher writes on the whiteboard for it, at most 28 characters (a formula, a
working line or a few key words; empty if nothing). Plain text: no markdown, no LaTeX; use symbols like ², √, ×,
÷, →, π, θ, Δ.
Where a picture helps with fractions, parts of a whole or sharing, add "pics" to a step: up to 2 pictures, each
{"shaded","parts"} for a pizza (or paratha) cut into "parts" equal slices with "shaded" coloured (parts 1 to 12;
"shaded" more than "parts" draws more pizzas, up to 3), with "kind":"bar" for a chocolate bar, grid or fraction-kit
strip of "parts" boxes, with "kind":"line" for a number line from 0 with "shaded" jumps of 1/"parts", or with
"sweets" for that many sweets shared into "parts" equal groups with "shaded" groups coloured (at most 24 sweets).
Otherwise leave pics out.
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
              properties: { shaded: { type: 'integer' }, parts: { type: 'integer' }, sweets: { type: 'integer' }, kind: { type: 'string', enum: ['pizza', 'bar', 'line'] } },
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
      pics: z
        .array(z.object({ shaded: z.number().int(), parts: z.number().int(), sweets: z.number().int().optional(), kind: z.enum(['pizza', 'bar', 'line']).optional().catch(undefined) }))
        .optional()
        .catch(undefined),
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
 * Asks Gemini for a solution, the fallback model if the first is slow or fails, or writes a wrong sum
 * (checkMaths). Throws if all fail; returns null for an unusable (e.g. off-topic) reply, without
 * asking again.
 */
/**
 * The answer the student just had in the class, sent back with their next doubt, so a follow-up ("I
 * didn't get it", "why?", "another example") is answered about it, in a new way.
 */
export type Earlier = { question: string; answer: string; said: string[] };

/**
 * Gemini's answer to a doubt. onFirst(text) is called as soon as the answer's first sentence is
 * written and its maths checked (about 1.5-2 s), so the class can say it while the rest is written;
 * it is then the solution's first line (firstSentenceApart), unless that model fails afterwards and
 * another one answers.
 */
export function writeSolution(question: string, apiKey: string, earlier?: Earlier, onFirst?: (text: string) => void): Promise<Solution | null> {
  let told = false;
  const first = (text: string) => {
    if (told) return;
    told = true;
    onFirst?.(text);
  };
  return firstAnswer(MODELS, (model, waitMs, signal, claim) => ask(question, apiKey, model, waitMs, earlier, signal, claim, first));
}

/**
 * The free key's speed swings: a model that usually answers in 5 s sometimes takes over 10. So the
 * next model starts HEDGE_MS after the last one (or as soon as it fails) until one of them claims the
 * answer (it has written its first sentence, or finished): the others are cancelled then, and its
 * answer is the one used. If it fails after claiming, the next model goes on. An answer of null
 * (off-topic) counts as an answer. 30 s in all: the student is waiting (the teacher says so). Costs a
 * second free answer only when the first model is slow to start.
 */
export function firstAnswer<T>(
  models: { model: string; waitMs: number }[],
  ask: (model: string, waitMs: number, signal: AbortSignal, claim: () => boolean) => Promise<T>,
  hedgeMs = HEDGE_MS,
  totalMs = TOTAL_MS,
): Promise<T> {
  const all = AbortSignal.timeout(totalMs);
  return new Promise((resolve, reject) => {
    const running = new Set<AbortController>();
    let next = 0;
    let done = false;
    let owner: AbortController | null = null;
    let last: unknown = new Error('no model answered in time');
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      done = true;
      clearTimeout(timer);
      running.forEach((c) => c.abort());
    };
    const launch = () => {
      clearTimeout(timer);
      if (done || owner) return;
      if (next >= models.length) {
        if (!running.size) {
          finish();
          reject(last);
        }
        return;
      }
      const { model, waitMs } = models[next++]!;
      const mine = new AbortController();
      running.add(mine);
      const claim = () => {
        if (done || (owner && owner !== mine)) return false;
        if (!owner) {
          owner = mine;
          clearTimeout(timer);
          running.forEach((c) => c !== mine && c.abort());
        }
        return true;
      };
      ask(model, waitMs, AbortSignal.any([mine.signal, all]), claim)
        .then((answer) => {
          if (done || owner !== mine) return;
          finish();
          resolve(answer);
        })
        .catch((err) => {
          if (done) return;
          if (owner === mine) owner = null;
          if (!mine.signal.aborted || all.aborted) last = err;
          console.warn(`[lesson] ${model} failed:`, err instanceof Error ? err.message : err);
        })
        .finally(() => {
          running.delete(mine);
          launch();
        });
      timer = setTimeout(launch, hedgeMs);
    };
    launch();
  });
}

/**
 * The first line of an answer being written (the JSON so far): its first step's first sentence, as
 * firstSentenceApart will cut it; undefined until it is known, null when the doubt is off-topic.
 */
export function firstLine(json: string): string | null | undefined {
  if (/"off_topic"\s*:\s*true/.test(json)) return null;
  const m = /"steps"\s*:\s*\[\s*\{[^{}]*?"say"\s*:\s*"/.exec(json);
  if (!m) return undefined;
  const { value, closed } = readString(json, m.index + m[0].length);
  const say = value.trimStart();
  const cut = say.match(/^([^]+?[.!?])\s+\S/);
  if (cut) return cut[1]!;
  return closed ? clip(say, 200) || undefined : undefined;
}

// A JSON string's text from position i, and whether its closing quote has been written yet.
function readString(s: string, i: number): { value: string; closed: boolean } {
  let raw = '';
  for (; i < s.length; i++) {
    const ch = s[i]!;
    if (ch === '\\') {
      const esc = s[i + 1] === 'u' ? 6 : 2;
      if (i + esc > s.length) break; // an escape cut in half: wait for the rest
      raw += s.slice(i, i + esc);
      i += esc - 1;
      continue;
    }
    if (ch === '"') return { value: JSON.parse(`"${raw}"`), closed: true };
    raw += ch;
  }
  return { value: JSON.parse(`"${raw}"`), closed: false };
}

// Server-sent events from Gemini's stream: the text of each chunk.
async function* chunks(res: Response): AsyncIterable<string> {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line.startsWith('data:')) continue;
      try {
        const parts = JSON.parse(line.slice(5))?.candidates?.[0]?.content?.parts ?? [];
        for (const p of parts) if (typeof p?.text === 'string') yield p.text;
      } catch {
        // a keep-alive or partial line
      }
    }
  }
}

async function ask(
  question: string,
  apiKey: string,
  model: string,
  waitMs: number,
  earlier: Earlier | undefined,
  signal: AbortSignal,
  claim: () => boolean,
  onFirst: (text: string) => void,
): Promise<Solution | null> {
  const started = Date.now();
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: [{ role: 'user', parts: [{ text: prompt(question, earlier) }] }],
      generationConfig: { responseMimeType: 'application/json', responseJsonSchema: SCHEMA, thinkingConfig: { thinkingLevel: thinkingFor(model) } },
    }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(waitMs)]),
  });
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  let text = '';
  let first: string | null | undefined;
  for await (const chunk of chunks(res)) {
    text += chunk;
    if (first !== undefined) continue;
    first = firstLine(text);
    if (!first) continue;
    // Said before the rest is written: its maths is checked on its own first.
    if (!checkMaths(first)) throw new Error(`${model} wrote a wrong sum`);
    if (!claim()) throw new Error('another model answered first');
    onFirst(first);
    // How long a student waited for the first words (the logs show where any slowness is).
    console.log(`[lesson] ${model}: first line in ${Date.now() - started} ms`);
  }
  if (!claim()) throw new Error('another model answered first');
  // Off-topic is an answer (null); an answer that can't be read fails this model, so the next answers.
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error(`${model} wrote unreadable JSON`);
  }
  console.log(`[lesson] ${model}: whole answer in ${Date.now() - started} ms`);
  if ((raw as { off_topic?: unknown } | null)?.off_topic === true) return null;
  const solution = toSolution(raw);
  if (!solution) throw new Error(`${model} wrote an unusable answer`);
  return checked(solution, model);
}

// The doubt, with the class's own material about it (retrieval: fraction-knowledge.ts), so the answer
// sticks to what the class teaches.
// With the answer the student just had (`earlier`), so a follow-up is about it and explained afresh.
export function prompt(question: string, earlier?: Earlier) {
  const refs = reference(earlier ? `${earlier.question} ${question}` : question);
  const before = earlier
    ? `Earlier in this class the student asked: "${earlier.question}"\nYou explained: "${earlier.said.join(' ')}"\nAnswer: "${earlier.answer}"\n` +
      'If the new doubt is about that ("I didn\'t get it", "why?", "another example", a step they missed), explain it again in a ' +
      'different way: simpler words, smaller steps, a new everyday example and a different picture, without repeating your ' +
      'earlier sentences; answer exactly what they ask about it. If it is a new doubt, just answer it.\n\n'
    : '';
  return `${refs.length ? `From the class's NCERT lesson and ready answers (use these facts, words and examples; do not contradict them):\n${refs.map((r) => `- ${r}`).join('\n')}\n\n` : ''}${before}The student's doubt: ${question}`;
}

/**
 * Never shows a wrong sum: every "=", "<", ">" in the answer is worked out exactly (fraction-solver.ts);
 * a wrong one fails the model (the next one tries). A quiz whose marked answer is wrong is dropped.
 */
function checked(solution: Solution, model: string): Solution {
  const text = [...solution.steps.flatMap((s) => [s.say, s.board]), solution.answer].join(' | ');
  if (!checkMaths(text)) throw new Error(`${model} wrote a wrong sum`);
  const q = solution.quiz;
  if (!q) return solution;
  const right = solveFraction(q.question)?.answer.split('=').at(-1);
  const want = right ? valueOf(right) : null;
  const marked = valueOf(q.options[q.answer] ?? '');
  const wrongQuiz = !checkMaths(`${q.question} ${q.hint}`) || (want && (!marked || want.n * marked.d !== marked.n * want.d));
  return wrongQuiz ? { ...solution, quiz: undefined } : solution;
}

/**
 * A live answer with its first sentence as a line of its own (the rest of that step follows,
 * under the same board line). The server makes each line's voice as it is asked for, and a long
 * line takes longer, so the teacher starts speaking sooner.
 */
export function firstSentenceApart(solution: Solution): Solution {
  const [first, ...rest] = solution.steps;
  const m = first?.say.match(/^([^]+?[.!?])\s+([^]+)$/);
  if (!m) return solution;
  return { ...solution, steps: [{ ...first, say: m[1] }, { who: first.who, say: m[2], board: '' }, ...rest] };
}

/**
 * What the AI teacher says for a solution, line by line: the steps, the answer, the quiz, and where
 * each line's voice is: a ready answer's recorded clip (`recorded`), else the teacher's voice made
 * for it on our server (/api/lesson/voice). The token lets that route speak only lines this
 * student was actually given, not any text someone sends it.
 */
export function spokenLines(solution: Solution, studentId: string, recorded = false) {
  return discussion(solution).map(({ who, text }) => {
    const token = voiceToken(text, studentId, who);
    const url = recorded ? voiceFile({ who, text }, CLASS_VOICE) : `/api/lesson/voice?${new URLSearchParams({ text, token })}`;
    return { who, text, token, url };
  });
}

/** One line the teacher says, with its voice (see spokenLines): the live answer's first line, sent early. */
export function spokenLine(text: string, studentId: string) {
  const token = voiceToken(text, studentId, 'mentor');
  return { who: 'mentor' as const, text, token, url: `/api/lesson/voice?${new URLSearchParams({ text, token })}` };
}

export function voiceToken(text: string, studentId: string, who: 'mentor' | 'student' = 'mentor') {
  return createHmac('sha256', process.env.NEXTAUTH_SECRET ?? '').update(`voice|${studentId}|${who}|${text}`).digest('hex');
}

export function validVoiceToken(text: string, studentId: string, token: string, who: 'mentor' | 'student' = 'mentor') {
  const want = Buffer.from(voiceToken(text, studentId, who), 'hex');
  const got = Buffer.from(token, 'hex');
  return got.length === want.length && timingSafeEqual(got, want);
}
