// The Fractions class's before-and-after check (Step 2 of the YC plan): 5 questions before the class
// and 5 after, the same skills with different numbers, so the score change shows what the class
// taught. Answers are kept like game rounds (ai_class_attempts, lessons below) and marked on the
// server from the student's picks, never from a score the browser sends.

import type { Lang } from './lang';

export type CheckKind = 'pre' | 'post';
export type CheckQuestion = { id: string; skill: string; question: string; options: string[]; answer: number };

export const CHECK_LESSON: Record<CheckKind, string> = { pre: 'fractions-check-pre', post: 'fractions-check-post' };

export const CHECKS: Record<CheckKind, CheckQuestion[]> = {
  pre: [
    { id: 'q1', skill: 'naming', question: 'A pizza is cut into 4 equal slices. Riya eats 1 slice. What fraction did she eat?', options: ['1/4', '1/3', '4/1'], answer: 0 },
    { id: 'q2', skill: 'equivalent', question: 'Which fraction is the same amount as 1/2?', options: ['1/3', '2/4', '2/3'], answer: 1 },
    { id: 'q3', skill: 'compare', question: 'Which is bigger, 2/5 or 3/5?', options: ['2/5', '3/5', 'They are equal'], answer: 1 },
    { id: 'q4', skill: 'half', question: 'Is 5/8 more than, less than, or exactly a half?', options: ['Less than a half', 'Exactly a half', 'More than a half'], answer: 2 },
    { id: 'q5', skill: 'whole', question: '3/8 of a bar is eaten. How much is left to make one whole?', options: ['3/8', '5/8', '1/8'], answer: 1 },
  ],
  post: [
    { id: 'q1', skill: 'naming', question: 'A chocolate has 6 equal pieces. Arjun eats 1 piece. What fraction did he eat?', options: ['1/5', '6/1', '1/6'], answer: 2 },
    { id: 'q2', skill: 'equivalent', question: 'Which fraction is the same amount as 1/3?', options: ['2/6', '1/6', '3/1'], answer: 0 },
    { id: 'q3', skill: 'compare', question: 'Which is bigger, 1/4 or 1/3?', options: ['1/4', '1/3', 'They are equal'], answer: 1 },
    { id: 'q4', skill: 'half', question: 'Is 3/6 more than, less than, or exactly a half?', options: ['Exactly a half', 'More than a half', 'Less than a half'], answer: 0 },
    { id: 'q5', skill: 'whole', question: '2/5 of a bar is eaten. How much is left to make one whole?', options: ['2/5', '1/5', '3/5'], answer: 2 },
  ],
};

/** Marks the picks (one option index per question, in order): which were right. */
export function mark(kind: CheckKind, picks: number[]): boolean[] {
  return CHECKS[kind].map((q, i) => picks[i] === q.answer);
}

export type CheckRow = { studentId: string; lessonId: string; solved: boolean; at: Date };

/**
 * The learning gain: students who took both checks, their average score before and after (0-1).
 * A student's latest check of each kind counts (a retake replaces the earlier one).
 */
export function learningGain(rows: CheckRow[]) {
  const latest = new Map<string, { pre?: { at: number; right: number; n: number }; post?: { at: number; right: number; n: number } }>();
  // One check is the rows a student wrote at one moment for one kind.
  const groups = new Map<string, { studentId: string; kind: CheckKind; at: number; right: number; n: number }>();
  for (const r of rows) {
    const kind = r.lessonId === CHECK_LESSON.pre ? 'pre' : r.lessonId === CHECK_LESSON.post ? 'post' : null;
    if (!kind) continue;
    const key = `${r.studentId}|${kind}|${r.at.getTime()}`;
    const g = groups.get(key) ?? { studentId: r.studentId, kind, at: r.at.getTime(), right: 0, n: 0 };
    g.n++;
    if (r.solved) g.right++;
    groups.set(key, g);
  }
  for (const g of groups.values()) {
    const s = latest.get(g.studentId) ?? {};
    if (!s[g.kind] || s[g.kind]!.at < g.at) s[g.kind] = { at: g.at, right: g.right, n: g.n };
    latest.set(g.studentId, s);
  }
  const both = [...latest.values()].filter((s) => s.pre && s.post);
  const avg = (k: 'pre' | 'post') => (both.length ? both.reduce((sum, s) => sum + s[k]!.right / s[k]!.n, 0) / both.length : null);
  return { students: both.length, pre: avg('pre'), post: avg('post'), tookPre: [...latest.values()].filter((s) => s.pre).length };
}

// ---- Hindi and Hinglish: the same questions and answers (marking is unchanged), words translated ----


type Words = { question: string; options: string[] };
const CHECK_TEXT: Record<Exclude<Lang, 'en'>, Record<CheckKind, Words[]>> = {
  hi: {
    pre: [
      { question: 'एक पिज़्ज़ा 4 बराबर टुकड़ों में कटा है। रिया 1 टुकड़ा खाती है। उसने कितना भाग खाया?', options: ['1/4', '1/3', '4/1'] },
      { question: 'कौन सी भिन्न 1/2 के बराबर है?', options: ['1/3', '2/4', '2/3'] },
      { question: 'कौन बड़ा है, 2/5 या 3/5?', options: ['2/5', '3/5', 'दोनों बराबर'] },
      { question: 'क्या 5/8 आधे से ज़्यादा है, कम है, या बिल्कुल आधा?', options: ['आधे से कम', 'बिल्कुल आधा', 'आधे से ज़्यादा'] },
      { question: 'एक चॉकलेट का 3/8 खा लिया। एक पूरा बनाने के लिए कितना बचा है?', options: ['3/8', '5/8', '1/8'] },
    ],
    post: [
      { question: 'एक चॉकलेट में 6 बराबर टुकड़े हैं। अर्जुन 1 टुकड़ा खाता है। उसने कितना भाग खाया?', options: ['1/5', '6/1', '1/6'] },
      { question: 'कौन सी भिन्न 1/3 के बराबर है?', options: ['2/6', '1/6', '3/1'] },
      { question: 'कौन बड़ा है, 1/4 या 1/3?', options: ['1/4', '1/3', 'दोनों बराबर'] },
      { question: 'क्या 3/6 आधे से ज़्यादा है, कम है, या बिल्कुल आधा?', options: ['बिल्कुल आधा', 'आधे से ज़्यादा', 'आधे से कम'] },
      { question: 'एक चॉकलेट का 2/5 खा लिया। एक पूरा बनाने के लिए कितना बचा है?', options: ['2/5', '1/5', '3/5'] },
    ],
  },
  hinglish: {
    pre: [
      { question: 'Ek pizza 4 equal slices mein kata hai. Riya 1 slice khaati hai. Usne kitna fraction khaaya?', options: ['1/4', '1/3', '4/1'] },
      { question: 'Kaunsa fraction 1/2 ke barabar hai?', options: ['1/3', '2/4', '2/3'] },
      { question: 'Kaun bada hai, 2/5 ya 3/5?', options: ['2/5', '3/5', 'Dono same'] },
      { question: 'Kya 5/8 half se zyada hai, kam hai, ya bilkul half?', options: ['Half se kam', 'Bilkul half', 'Half se zyada'] },
      { question: 'Ek chocolate bar ka 3/8 kha liya. Ek whole banane ke liye kitna bacha hai?', options: ['3/8', '5/8', '1/8'] },
    ],
    post: [
      { question: 'Ek chocolate mein 6 equal pieces hain. Arjun 1 piece khaata hai. Usne kitna fraction khaaya?', options: ['1/5', '6/1', '1/6'] },
      { question: 'Kaunsa fraction 1/3 ke barabar hai?', options: ['2/6', '1/6', '3/1'] },
      { question: 'Kaun bada hai, 1/4 ya 1/3?', options: ['1/4', '1/3', 'Dono same'] },
      { question: 'Kya 3/6 half se zyada hai, kam hai, ya bilkul half?', options: ['Bilkul half', 'Half se zyada', 'Half se kam'] },
      { question: 'Ek chocolate bar ka 2/5 kha liya. Ek whole banane ke liye kitna bacha hai?', options: ['2/5', '1/5', '3/5'] },
    ],
  },
};

/** The check's questions in a language (the same answers as CHECKS). */
export function checkIn(kind: CheckKind, lang: Lang): CheckQuestion[] {
  if (lang === 'en') return CHECKS[kind];
  return CHECKS[kind].map((q, i) => ({ ...q, ...CHECK_TEXT[lang][kind][i]! }));
}
