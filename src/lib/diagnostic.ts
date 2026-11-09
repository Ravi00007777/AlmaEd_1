// The free diagnostic test, worked out without a database (tested in test/diagnostic.test.ts):
// picking a balanced set of questions, marking it, and the report's strengths, gaps and plan.

export const SKILLS = ['RECALL', 'UNDERSTANDING', 'APPLICATION', 'REASONING'] as const;
export type Skill = (typeof SKILLS)[number];
export const SKILL_LABEL: Record<Skill, string> = { RECALL: 'Recall', UNDERSTANDING: 'Understanding', APPLICATION: 'Application', REASONING: 'Reasoning' };
export const TEST_SIZE = 12;
export const TEST_MINUTES = 15;

type Q = { id: string; skill: string; answerIndex: number };
export type SkillScores = Record<Skill, { right: number; total: number }>;

/** Up to TEST_SIZE questions, taken from each skill in turn so all four are covered. `shuffle` is injected for tests. */
export function pickQuestions<T extends { skill: string }>(bank: T[], shuffle: <U>(xs: U[]) => U[] = randomOrder): T[] {
  const bySkill = SKILLS.map((s) => shuffle(bank.filter((q) => q.skill === s)));
  const picked: T[] = [];
  for (let round = 0; picked.length < TEST_SIZE && bySkill.some((qs) => qs.length > round); round++) {
    for (const qs of bySkill) if (qs[round] && picked.length < TEST_SIZE) picked.push(qs[round]!);
  }
  return picked;
}

function randomOrder<U>(xs: U[]): U[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Marks answers (-1 = unanswered) against the questions, in the same order. */
export function score(questions: Q[], answers: number[]) {
  const bySkill = Object.fromEntries(SKILLS.map((s) => [s, { right: 0, total: 0 }])) as SkillScores;
  let right = 0;
  questions.forEach((q, i) => {
    const s = bySkill[q.skill as Skill];
    const ok = answers[i] === q.answerIndex;
    if (ok) right++;
    if (s) {
      s.total++;
      if (ok) s.right++;
    }
  });
  return { right, total: questions.length, bySkill };
}

const pct = (x: { right: number; total: number }) => (x.total ? Math.round((x.right / x.total) * 100) : 0);

const PLAN: Record<Skill, string> = {
  RECALL: 'Short daily revision of facts and definitions, with quick quizzes so they stick.',
  UNDERSTANDING: 'Rebuild the key ideas with pictures and examples before more practice, so the "why" is clear.',
  APPLICATION: 'Word problems every week, solved step by step with the mentor, then on their own.',
  REASONING: 'Puzzles and multi-step problems that ask "how do you know?", talked through in class.',
};

/** Strengths (≥70%), gaps (<50%) and a suggested plan, from the skill scores. */
export function report(bySkill: SkillScores) {
  const tested = SKILLS.filter((s) => bySkill[s].total > 0);
  const strengths = tested.filter((s) => pct(bySkill[s]) >= 70);
  const gaps = tested.filter((s) => pct(bySkill[s]) < 50).sort((a, b) => pct(bySkill[a]) - pct(bySkill[b]));
  const plan = gaps.length
    ? gaps.map((s) => `${SKILL_LABEL[s]}: ${PLAN[s]}`)
    : ['Keep the momentum: harder problems and timed practice, with a weekly test to track progress.'];
  return { skills: tested.map((s) => ({ skill: s, label: SKILL_LABEL[s], percent: pct(bySkill[s]) })), strengths, gaps, plan };
}
