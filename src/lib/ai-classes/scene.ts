// AI general classes: what a lesson is made of, checked with zod. Scene commands are a fixed
// vocabulary: the lesson file and the LLM's doubt answers may only draw with these (never code or
// HTML); anything else is dropped.
import { z } from 'zod';

const D = z.number().int().min(1).max(12); // a denominator the board can draw
const N = z.number().int().min(0).max(36); // a numerator: up to 3 wholes of twelfths
const FRACTION = z.string().regex(/^\d{1,2}\/\d{1,2}$/); // "3/4"

// Parts of the board a `highlight` can point at.
export const TERMS = ['numerator', 'denominator', 'whole', 'parts', 'shaded', 'line', 'step'] as const;

export const SceneCommand = z.discriminatedUnion('cmd', [
  // A bar cut into d equal parts, n of them shaded; `highlight` rings those parts (0-based).
  z.object({ cmd: z.literal('show_fraction_bar'), n: N, d: D, highlight: z.array(z.number().int().min(0).max(35)).max(12).optional() }),
  // A circle (pizza, roti) cut into d equal slices, n shaded; more than d draws more circles (up to 3).
  z.object({ cmd: z.literal('show_circle_fraction'), n: N, d: D }),
  // A number line from min to max (whole numbers), with the given fractions marked on it.
  z.object({ cmd: z.literal('show_number_line'), min: z.number().int().min(0).max(3), max: z.number().int().min(1).max(4), marks: z.array(FRACTION).max(6) }),
  // n/d, then the same fraction times 2, 3, ... k (the ladder of equivalent fractions).
  z.object({ cmd: z.literal('show_equivalent_ladder'), n: N, d: D, k: z.number().int().min(2).max(4) }),
  // A line of working on the board.
  z.object({ cmd: z.literal('write_step'), text: z.string().min(1).max(40) }),
  // Points at a part of the board (see TERMS).
  z.object({ cmd: z.literal('highlight'), termId: z.enum(TERMS) }),
  z.object({ cmd: z.literal('clear') }),
]);
export type SceneCommand = z.infer<typeof SceneCommand>;

/** The commands that are valid; the rest (from an LLM) are dropped, never drawn. */
export function validScene(raw: unknown): SceneCommand[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((c) => {
    const parsed = SceneCommand.safeParse(c);
    if (!parsed.success) return [];
    const s = parsed.data;
    if (s.cmd === 'show_number_line' && s.min >= s.max) return [];
    if ((s.cmd === 'show_fraction_bar' || s.cmd === 'show_circle_fraction' || s.cmd === 'show_equivalent_ladder') && s.n > s.d * 3) return [];
    return [s];
  });
}

/** A beat's sentences, as the narration is cut (and cues count them). */
export const sentences = (speech: string) => speech.match(/[^.!?]+[.!?]+["”']?/g)?.map((s) => s.trim()) ?? [speech.trim()];

export const Beat = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    topic: z.string(),
    speech: z.string().min(1).max(320),
    scene: z.array(SceneCommand).max(8),
    // Scene command `scene` fires when sentence `at` starts (0-based). Commands without a cue fire at once.
    cues: z.array(z.object({ at: z.number().int().min(0), scene: z.number().int().min(0) })),
    // A question for the child; `options` are the buttons to tap (the answer is one of them).
    check: z.object({ prompt: z.string().max(140), answer: z.string().max(20), hint: z.string().max(160), options: z.array(z.string().max(20)).min(2).max(4) }).optional(),
    reviewStatus: z.enum(['draft', 'approved']),
  })
  .superRefine((b, ctx) => {
    const count = sentences(b.speech).length;
    if (count > 3) ctx.addIssue({ code: 'custom', message: `${b.id}: more than 3 sentences` });
    for (const c of b.cues) if (c.at >= count || c.scene >= b.scene.length) ctx.addIssue({ code: 'custom', message: `${b.id}: cue out of range` });
    if (b.check && !b.check.options.includes(b.check.answer)) ctx.addIssue({ code: 'custom', message: `${b.id}: answer not an option` });
  });
export type Beat = z.infer<typeof Beat>;

export const Lesson = z.object({
  id: z.string(),
  title: z.string(),
  grade: z.string(),
  topics: z.array(z.object({ id: z.string(), title: z.string() })),
  beats: z.array(Beat).min(1),
});
export type Lesson = z.infer<typeof Lesson>;

// Made by scripts/generate-narration.ts: each beat's audio and when each sentence starts and ends (s).
export const Narration = z.object({
  voice: z.string(),
  clips: z.record(z.object({ src: z.string(), text: z.string(), sentences: z.array(z.object({ start: z.number(), end: z.number() })) })),
});
export type Narration = z.infer<typeof Narration>;

// What the whiteboard shows: the pictures drawn (the last 2 stay), the working (last 4 lines), and
// the part pointed at.
type Drawing = Exclude<SceneCommand, { cmd: 'write_step' | 'highlight' | 'clear' }>;
export type Board = { drawings: (Drawing & { key: number })[]; steps: { text: string; key: number }[]; highlight: (typeof TERMS)[number] | null };
export const emptyBoard = (): Board => ({ drawings: [], steps: [], highlight: null });

let keys = 0;
export function applyScene(board: Board, c: SceneCommand): Board {
  switch (c.cmd) {
    case 'clear':
      return emptyBoard();
    case 'highlight':
      return { ...board, highlight: c.termId };
    case 'write_step':
      return { ...board, steps: [...board.steps, { text: c.text, key: ++keys }].slice(-4) };
    default:
      return { ...board, drawings: [...board.drawings, { ...c, key: ++keys }].slice(-2), highlight: null };
  }
}

/** The board as it is when beat `index` starts (every earlier beat's commands, in order). */
export function boardBefore(beats: Pick<Beat, 'scene'>[], index: number): Board {
  return beats.slice(0, index).reduce((b, beat) => beat.scene.reduce(applyScene, b), emptyBoard());
}
