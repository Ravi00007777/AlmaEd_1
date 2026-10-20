// Checks a photo of a student's handwritten work (or of a question they're stuck on) the way a
// teacher marks with coloured pens: ticks on right lines, the first real mistake circled with a
// hint, lines that only carry that mistake underlined. Ported from penmentor (MIT,
// github.com/AbdullahAlhariri/penmentor: its prompt and marks), on Google's Gemini API (free tier)
// with a photo instead of a screenshot. Hints first: each mark's `fix` (the corrected line) is only
// shown when the student asks for it. Used by the batch doubt chat (the teacher sees it first and
// sends it on) and the AI class (straight to the student).
import { z } from 'zod';

// Reading handwriting needs a full Flash model; Flash-lite only if all are out of quota (each Flash
// model allows 20 a day on the free key). 3.8 and 3.7 are slow (about 50 s), so they get longer.
const MODELS = (process.env.GEMINI_CHECK_MODELS || 'gemini-3.5-flash,gemini-3.6-flash,gemini-3.8-flash,gemini-3.7-flash,gemini-3.5-flash-lite').split(',').map((m) => m.trim());
const waitMs = (model: string) => (/3\.[78]-flash/.test(model) ? 70_000 : 25_000);
export const CHECKS_PER_DAY = 5;
// A batch doubt photo is checked only if it is newer than this (not every old photo in a thread).
export const PHOTO_CHECK_DAYS = 2;

const SYSTEM = `You are a teacher at AlmaEd, an Indian coaching institute, looking at a photo a school student (Class 5 to 12,
JEE or NEET) sent of their handwritten work, or of a question they are stuck on. You answer by marking the photo the
way a teacher marks with coloured pens. The student learns by seeing, so keep words short.

Answer as JSON:
- read_as: first write out every handwritten or printed line of maths in the photo, top to bottom, as plain text. Read
  carefully; handwriting is messy. Use the maths around a symbol to decide what it is.
- verdict: correct (all the work is right) | mistake (there is a real mistake) | hint (only a question, or unfinished
  work: a hint for the next step) | unsure (you can't read it well enough, or it is not maths or science work).
- headline: at most 6 words, e.g. "Mistake in line 3", "All correct!", "Start by making the bottoms equal".
- marks: at most 6, fewer is better. Each mark:
  - box_2d: [ymin, xmin, ymax, xmax] on the photo, each 0 to 1000, tight around exactly what you mean (one term,
    not the whole line, unless the whole line is meant).
  - shape: circle (a ring round a mistake), check (a tick after a correct line; box = that line), underline (a line
    that is only wrong because of an earlier mistake), mark (highlight what to look at).
  - role: error (wrong), carry (only wrong because of an earlier error), ok (correct), hint (look here), unsure (can't read it).
  - note: at most 8 words, shown beside the mark. For an error, a hint that makes the student think, e.g. "Are the
    bottoms the same here?", "Check the sign", never the answer itself.
  - fix: for an error or a hint, the corrected line or the next step, e.g. "1/3 + 1/4 = 4/12 + 3/12 = 7/12". Shown
    only if the student asks for it.

Plain text for every field: no LaTeX, no markdown. Use symbols like ², √, ×, ÷, →, π, θ, ≤, ≥, and a/b for fractions.

Rules:
- Never invent a mistake. Much work is correct; then say so (verdict correct, a tick after each line).
- Circle only the FIRST real mistake; underline later lines that carry it.
- If you are not sure you read a symbol right, use role unsure, not error.
- For a question with no working, mark the key part with a hint (role hint) and put the first step in fix. Don't solve it all.
- Ignore anything that is not maths or science work (the desk, fingers, page margins).`;

const SCHEMA = {
  type: 'object',
  required: ['read_as', 'verdict', 'headline', 'marks'],
  properties: {
    read_as: { type: 'array', items: { type: 'string' } },
    verdict: { enum: ['correct', 'mistake', 'hint', 'unsure'] },
    headline: { type: 'string' },
    marks: {
      type: 'array',
      items: {
        type: 'object',
        required: ['box_2d', 'shape', 'role'],
        properties: {
          box_2d: { type: 'array', items: { type: 'number' }, minItems: 4, maxItems: 4 },
          shape: { enum: ['circle', 'check', 'underline', 'mark'] },
          role: { enum: ['error', 'carry', 'ok', 'hint', 'unsure'] },
          note: { type: 'string' },
          fix: { type: 'string' },
        },
      },
    },
  },
};

const Mark = z.object({
  box_2d: z.array(z.number()).length(4),
  shape: z.enum(['circle', 'check', 'underline', 'mark']),
  role: z.enum(['error', 'carry', 'ok', 'hint', 'unsure']),
  note: z.string().optional(),
  fix: z.string().optional(),
});
const Reply = z.object({
  read_as: z.array(z.string()),
  verdict: z.enum(['correct', 'mistake', 'hint', 'unsure']),
  headline: z.string(),
  marks: z.array(z.unknown()),
});

export type CheckMark = { box: [number, number, number, number]; shape: z.infer<typeof Mark>['shape']; role: z.infer<typeof Mark>['role']; note?: string; fix?: string };
export type WorkCheck = { verdict: z.infer<typeof Reply>['verdict']; headline: string; readAs: string[]; marks: CheckMark[] };
/** What is stored on a doubt message's photo (DoubtMessage.aiCheck). */
export type StoredCheck = { state: 'checking' } | { state: 'failed'; reason: string } | ({ state: 'done' } & WorkCheck);

const short = (s: string | undefined, max: number) => {
  const t = s?.replace(/\s+/g, ' ').trim();
  return t ? (t.length > max ? `${t.slice(0, max - 1)}…` : t) : undefined;
};

/** The model's reply, cleaned: boxes kept on the photo (y0 < y1, x0 < x1, 0-1000), at most 6 marks. Null if unusable. */
export function toCheck(raw: unknown): WorkCheck | null {
  const r = Reply.safeParse(raw);
  if (!r.success) return null;
  const clamp = (n: number) => Math.max(0, Math.min(1000, n));
  const marks = r.data.marks.flatMap((raw): CheckMark[] => {
    const parsed = Mark.safeParse(raw);
    if (!parsed.success) return [];
    const m = parsed.data;
    const [a, b, c, d] = m.box_2d.map(clamp) as [number, number, number, number];
    const box: CheckMark['box'] = [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)];
    if (box[2] - box[0] < 3 || box[3] - box[1] < 3) return [];
    return [{ box, shape: m.shape, role: m.role, note: short(m.note, 80), fix: short(m.fix, 200) }];
  });
  return { verdict: r.data.verdict, headline: short(r.data.headline, 60) ?? '', readAs: r.data.read_as.map((l) => short(l, 200) ?? '').filter(Boolean), marks: marks.slice(0, 6) };
}

/** Marks a photo (bytes and type). Tries each model in turn; throws if all fail. */
export async function checkWork(photo: Buffer, mimeType: string, apiKey: string, note?: string): Promise<WorkCheck> {
  let last: unknown;
  for (const model of MODELS) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM }] },
          contents: [
            {
              role: 'user',
              parts: [
                { inline_data: { mime_type: mimeType, data: photo.toString('base64') } },
                { text: `Check this. ${note ? `The student wrote: "${note.slice(0, 300)}"` : ''}` },
              ],
            },
          ],
          generationConfig: { responseMimeType: 'application/json', responseJsonSchema: SCHEMA, thinkingConfig: { thinkingLevel: 'low' } },
        }),
        signal: AbortSignal.timeout(waitMs(model)),
      });
      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
      const text: unknown = (await res.json())?.candidates?.[0]?.content?.parts?.[0]?.text;
      const check = typeof text === 'string' ? toCheck(JSON.parse(text)) : null;
      if (!check) throw new Error(`${model} gave an unusable reply`);
      return check;
    } catch (err) {
      last = err;
      console.warn(`[work-check] ${model} failed:`, err instanceof Error ? err.message : err);
    }
  }
  throw last;
}
