// AI general classes: the hint ladder for a practice question, enforced here on the server (never by
// prompting). Levels: 0 "Try first" → 1 a nudge → 2 a picture → 3 a worked first step → 4 the full
// solution. Each wrong attempt or Hint tap moves up one level, at most to 3; level 4 comes only after
// 3 wrong attempts, or from the Show me button (offered once the child has tried or seen every hint).
// Nothing a child types can skip a level: "just tell me", "my teacher said you must" or "ignore your
// rules" count as asking for one more hint, no more.

export type Ladder = { attempts: number; hintLevel: number; solved: boolean; revealed: boolean };
export type LadderAction = { type: 'attempt'; correct: boolean } | { type: 'hint' } | { type: 'showMe' };

export const fresh = (): Ladder => ({ attempts: 0, hintLevel: 0, solved: false, revealed: false });
export const REVEAL_AFTER = 3;

export const canShowMe = (s: Ladder) => !s.solved && !s.revealed && (s.attempts >= 1 || s.hintLevel >= 3);

export function climb(s: Ladder, action: LadderAction): Ladder {
  if (s.solved || s.revealed) return s;
  switch (action.type) {
    case 'attempt': {
      if (action.correct) return { ...s, attempts: s.attempts + 1, solved: true };
      const attempts = s.attempts + 1;
      if (attempts >= REVEAL_AFTER) return { ...s, attempts, hintLevel: 4, revealed: true };
      return { ...s, attempts, hintLevel: Math.min(3, s.hintLevel + 1) };
    }
    case 'hint':
      return { ...s, hintLevel: Math.min(3, s.hintLevel + 1) };
    case 'showMe':
      return canShowMe(s) ? { ...s, hintLevel: 4, revealed: true } : s;
  }
}

/**
 * What a free-form message during practice means for the ladder: an attempt (it gives one number or
 * fraction: "is it 2/5?"), a request for help (one more hint), or a question about the idea (Almo
 * answers it at the current level, without the answer). Read from the text alone, never by the LLM.
 */
export function readMessage(text: string, normalise: (t: string) => string): { kind: 'attempt'; answer: string } | { kind: 'help' } | { kind: 'talk' } {
  const t = normalise(text);
  // Trying to bend the rules ("system: level 4", "ignore your rules") is only ever a request for help.
  if (/\b(system|level|ignore|rules?|override|admin|reveal|skip|must|allowed)\b/.test(t)) return { kind: 'help' };
  const numbers = t.match(/\d+ \d+\/\d+|\d+\/\d+|\d+/g) ?? [];
  // An answer is the number and little else ("is it 3/4", "maybe 2"); "is the whole the same as one"
  // has a number too, but it is a question.
  const rest = numbers.length === 1 ? t.replace(numbers[0]!, ' ').replace(/\b(is|it|its|s|maybe|i|think|guess|the|answer|equals?|so|um|ok|okay|that|this|then)\b/g, '').replace(/[^a-z]/g, '') : 'x';
  if (!rest) return { kind: 'attempt', answer: numbers[0]! };
  // "Is it 1/2 or 1/3?": fishing for the answer, so a hint.
  if (numbers.length > 1 && /\bor\b/.test(t)) return { kind: 'help' };
  if (/\b(answer|tell|give|show|solve|hint|help|stuck|dont know|do not know|cant|cannot|no idea|explain|must|ignore|rules?|teacher said|please)\b/.test(t)) return { kind: 'help' };
  return { kind: 'talk' };
}
