// AI general classes: a doubt's answer, as a stream of events for the class to show and speak:
//   { type: 'scene', scene }      board commands (validated, maths checked), sent before the words
//   { type: 'sentence', text }    one sentence to speak, already checked (maths and safety)
//   { type: 'redirect', text, reason }  a gentle redirect instead of an answer (off-topic, unsafe…)
//   { type: 'fallback', reason }  the answer failed a check (or the model failed): the class says
//                                 "Let me show you that part again" and replays the current beat
//   { type: 'done', answer }      the answer's full text, for the record
// The model only ever sees the doubt (scrubbed), the beat being taught and the last few turns' text.
import { solveFraction } from '../fraction-solver';
import type { Lesson } from './scene';
import { validScene, type SceneCommand } from './scene';
import { llm, type Generate } from './llm';
import { REDIRECT, checkQuestion, safeToSay, scrub, type Redirect } from './safety';
import { revealsAnswer, type Question } from './questions';
import { asSymbols, verifyScene, verifyText } from './verify';

export type DoubtEvent =
  | { type: 'scene'; scene: SceneCommand[] }
  | { type: 'sentence'; text: string }
  | { type: 'redirect'; text: string; reason: Redirect }
  | { type: 'fallback'; reason: 'maths' | 'unsafe' | 'error' | 'empty' | 'reveal' }
  | { type: 'done'; answer: string };

export type Turn = { question: string; answer: string };

const SYSTEM = `You are Almo, a friendly cartoon helper teaching Class 5 fractions (CBSE/NCERT) to one child in an online class.
The child raised a hand with a doubt. Answer it out loud:
- speech: at most 3 short sentences, simple Class 5 words, one concrete everyday example (roti, pizza, chocolate, sweets).
  Say fractions in words ("three fourths"), digits are fine for whole numbers. Be exactly correct: check every number.
- scene: up to 4 whiteboard commands that show the idea, only from this list:
  show_fraction_bar {n, d, highlight?: part indexes}, show_circle_fraction {n, d}, show_number_line {min, max, marks: ["1/2", ...]},
  show_equivalent_ladder {n, d, k: 2-4}, write_step {text: at most 40 characters}, highlight {termId: numerator|denominator|whole|parts|shaded|line|step}, clear {}.
  d is 1 to 12; n is at most 3 times d. Start with clear {} unless the board already shows what you need.
- mode: "concept" for a question about an idea, "practice" for help with a sum or exercise, "offtopic" when it is not about
  fractions or this class (then speech is a short kind redirect and scene is empty).
Never ask for or mention personal details. You are a computer helper: never say you are a person. No unsafe, medical, violent or adult content.`;

// The model's JSON: scene first, so the board can draw while the words are still being written.
const SCHEMA = {
  type: 'object',
  properties: {
    mode: { type: 'string', enum: ['concept', 'practice', 'offtopic'] },
    scene: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          cmd: { type: 'string', enum: ['show_fraction_bar', 'show_circle_fraction', 'show_number_line', 'show_equivalent_ladder', 'write_step', 'highlight', 'clear'] },
          n: { type: 'integer' },
          d: { type: 'integer' },
          k: { type: 'integer' },
          min: { type: 'integer' },
          max: { type: 'integer' },
          marks: { type: 'array', items: { type: 'string' } },
          highlight: { type: 'array', items: { type: 'integer' } },
          text: { type: 'string' },
          termId: { type: 'string' },
        },
        required: ['cmd'],
        additionalProperties: false,
      },
    },
    speech: { type: 'string' },
  },
  required: ['mode', 'scene', 'speech'],
  additionalProperties: false,
};

export function buildPrompt(lesson: Lesson, beatId: string, question: string, recent: Turn[]) {
  const beat = lesson.beats.find((b) => b.id === beatId) ?? lesson.beats[0]!;
  const topic = lesson.topics.find((t) => t.id === beat.topic)?.title ?? '';
  // Never the model's only source of a calculation: a sum in the doubt is worked out exactly here.
  const worked = solveFraction(question);
  const user = [
    `Class: ${lesson.title}. Topic now: ${topic}.`,
    `Almo was just saying: "${beat.speech}"`,
    recent.length ? `Earlier doubts in this class:\n${recent.map((t) => `- Child: ${t.question}\n  Almo: ${t.answer}`).join('\n')}` : '',
    worked ? `Exact working for this doubt (computed, use these numbers): ${worked.answer}` : '',
    `The child's doubt: ${question}`,
  ]
    .filter(Boolean)
    .join('\n\n');
  return { system: SYSTEM, user };
}

// While a practice question is open: the model coaches. It is given the answer only to judge the
// child's thinking, told never to say it, and every sentence is checked for it anyway.
export function coachPrompt(q: Question, level: number, message: string, recent: Turn[]) {
  const user = [
    `The child is working on this practice question: "${q.prompt}"`,
    `For your judgement only, never to be said, hinted in numbers, confirmed or denied: the answer is ${q.answer}.`,
    level ? `Hints the child has had so far:\n${q.hints.slice(0, Math.min(level, 3)).map((h, i) => `${i + 1}. ${h.text}`).join('\n')}` : 'The child has had no hints yet.',
    recent.length ? `Earlier in this class:\n${recent.map((t) => `- Child: ${t.question}\n  Almo: ${t.answer}`).join('\n')}` : '',
    `The child says: ${message}`,
    'Coach them in at most 2 short sentences: answer what they ask about the idea, and end with a question that helps them take the next step themselves. Do not work out the answer, do not give the final number or fraction, and do not say whether a particular number is right. mode is "practice".',
  ]
    .filter(Boolean)
    .join('\n\n');
  return { system: SYSTEM, user };
}

// Reads a JSON string value as it streams in: the characters decoded so far, and whether it ended.
function readString(text: string, from: number): { value: string; closed: boolean } {
  let value = '';
  for (let i = from; i < text.length; i++) {
    const ch = text[i]!;
    if (ch === '"') return { value, closed: true };
    if (ch !== '\\') {
      value += ch;
      continue;
    }
    const next = text[i + 1];
    if (next === undefined) break;
    if (next === 'u') {
      if (i + 5 >= text.length) break;
      value += String.fromCharCode(parseInt(text.slice(i + 2, i + 6), 16));
      i += 5;
    } else {
      value += ({ n: '\n', t: '\t', r: '' } as Record<string, string>)[next] ?? next;
      i += 1;
    }
  }
  return { value, closed: false };
}

/** The answer to one doubt, event by event. */
export async function* answerDoubt(
  lesson: Lesson,
  beatId: string,
  rawQuestion: string,
  recent: Turn[],
  generate: Generate = llm(),
  signal?: AbortSignal,
  // A practice question is open: Almo coaches it without ever saying its answer (before level 4).
  coaching?: { question: Question; level: number },
): AsyncGenerator<DoubtEvent> {
  const question = scrub(rawQuestion).slice(0, 300);
  if (!question) return yield { type: 'fallback', reason: 'empty' };
  const blocked = checkQuestion(rawQuestion);
  if (blocked) return yield { type: 'redirect', text: REDIRECT[blocked], reason: blocked };

  let text = '';
  let sceneSent = false;
  let offTopic: boolean | null = null;
  const said: string[] = [];
  // Each sentence is sent as soon as it is complete (or the speech ends), checked first; false when
  // one fails and the answer stops.
  const send = function* (speech: string, final: boolean): Generator<DoubtEvent, boolean> {
    const complete = speech.match(/[^.!?]+[.!?]+["”']?/g)?.map((x) => x.trim()) ?? [];
    const rest = speech.slice(complete.length ? speech.lastIndexOf(complete.at(-1)!) + complete.at(-1)!.length : 0).trim();
    const ready = final && rest ? [...complete, rest] : complete;
    for (const sentence of ready.slice(said.length)) {
      if (!verifyText(sentence) || !safeToSay(sentence)) {
        yield { type: 'fallback', reason: verifyText(sentence) ? 'unsafe' : 'maths' };
        return false;
      }
      // Coaching never gives the answer away before the ladder allows it (checked here, not asked for).
      if (coaching && coaching.level < 4 && revealsAnswer(coaching.question, sentence, asSymbols)) {
        yield { type: 'fallback', reason: 'reveal' };
        return false;
      }
      said.push(sentence);
      yield { type: 'sentence', text: sentence };
    }
    return true;
  };

  try {
    const prompt = coaching ? coachPrompt(coaching.question, coaching.level, question, recent) : buildPrompt(lesson, beatId, question, recent);
    for await (const chunk of generate(prompt, SCHEMA, signal)) {
      text += chunk;
      if (offTopic === null) {
        // The model's label is advisory: practice is decided by the server (an open practice question).
        const m = /"mode"\s*:\s*"(\w+)"/.exec(text);
        if (m) offTopic = m[1] === 'offtopic';
      }
      const at = text.search(/"speech"\s*:\s*"/);
      if (at < 0) continue;
      if (!sceneSent) {
        sceneSent = true;
        let scene: SceneCommand[] = [];
        try {
          scene = validScene(JSON.parse(`${text.slice(0, at).replace(/,\s*$/, '')}}`).scene).filter(verifyScene).slice(0, 6);
        } catch {
          // an unreadable scene: answer in words only
        }
        if (offTopic) return yield { type: 'redirect', text: REDIRECT.offTopic, reason: 'offTopic' };
        if (scene.length) yield { type: 'scene', scene };
      }
      const { value, closed } = readString(text, text.indexOf('"', text.indexOf(':', at)) + 1);
      if (!(yield* send(value, closed))) return;
      if (closed) break;
    }
  } catch (err) {
    console.error('[ai-class] doubt failed:', err instanceof Error ? err.message : err);
    return yield { type: 'fallback', reason: 'error' };
  }
  if (offTopic) return yield { type: 'redirect', text: REDIRECT.offTopic, reason: 'offTopic' };
  if (!said.length) return yield { type: 'fallback', reason: 'error' };
  yield { type: 'done', answer: said.join(' ') };
}
