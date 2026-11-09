import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickQuestions, report, score } from '../src/lib/diagnostic';

const same = <U>(xs: U[]) => xs;
const bank = ['RECALL', 'UNDERSTANDING', 'APPLICATION', 'REASONING'].flatMap((skill) =>
  Array.from({ length: 5 }, (_, i) => ({ id: `${skill}-${i}`, skill, answerIndex: 0 })),
);

test('diagnostic: 12 questions, 3 of each skill, from a bigger bank', () => {
  const picked = pickQuestions(bank, same);
  assert.equal(picked.length, 12);
  for (const s of ['RECALL', 'UNDERSTANDING', 'APPLICATION', 'REASONING']) assert.equal(picked.filter((q) => q.skill === s).length, 3);
  assert.equal(pickQuestions(bank.slice(0, 3), same).length, 3); // a small bank gives what it has
});

test('diagnostic: marking, strengths, gaps and plan', () => {
  const qs = pickQuestions(bank, same); // order: R,U,A,Re repeated
  const answers = qs.map((q) => (q.skill === 'RECALL' || q.skill === 'UNDERSTANDING' ? 0 : q.skill === 'REASONING' ? -1 : 1));
  const { right, total, bySkill } = score(qs, answers);
  assert.equal(right, 6);
  assert.equal(total, 12);
  const r = report(bySkill);
  assert.deepEqual(r.strengths, ['RECALL', 'UNDERSTANDING']);
  assert.deepEqual(r.gaps, ['APPLICATION', 'REASONING']);
  assert.match(r.plan[0]!, /^Application:/);
});
