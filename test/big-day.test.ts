import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CUTTER_ROUNDS, DINNER_QUESTIONS, ROOM_IDEA, byMisses, EPISODES, FOODS, HUNT_ROUNDS, POT_BOSS, POT_ROUNDS, HALWA_BOSS, HALWA_ROUNDS, PEG_BOSS, PEG_ROUNDS, MATTRESS_BOSS, MATTRESS_ROUNDS, QUILT_BOSS, QUILT_ROUNDS, SIP_BOSS, SIP_ROUNDS, TWIN_BOSS, TWIN_ROUNDS, eighths, gcd, more, onFraction, rightCards, twins, ROOMS, bigDayLines, cutPieces, isFair, shares, type Pt } from '../src/lib/big-day';

const fair = (food: keyof typeof FOODS, cuts: [Pt, Pt][], n: number) => isFair(shares(FOODS[food].poly, cutPieces(FOODS[food].poly, cuts)), n);

test('Fair Share Cutter: a cut is fair only when the pieces are the same size', () => {
  assert.ok(fair('paratha', [[[0, 100], [200, 100]]], 2), 'through the middle');
  assert.ok(fair('paratha', [[[10, 20], [190, 180]]], 2), 'any line through the centre halves a circle');
  assert.ok(!fair('paratha', [[[0, 60], [200, 60]]], 2), 'off the middle');
  assert.ok(!fair('paratha', [[[0, 0], [200, 0]]], 2), 'missing it is one piece');
  assert.ok(fair('sandwich', [[[32, 32], [168, 168]]], 2), 'corner to corner');
  assert.ok(fair('samosa', [[[100, 0], [100, 200]]], 2), 'the samosa from its top corner down');
  assert.ok(!fair('samosa', [[[0, 100], [200, 100]]], 2), 'across the samosa is not fair');
  assert.ok(fair('paratha', [[[0, 100], [200, 100]], [[100, 0], [100, 200]]], 4), 'two crossing cuts: four fourths');
  assert.ok(!fair('paratha', [[[0, 100], [200, 100]], [[40, 0], [160, 200]]], 4), 'two slanted cuts: unequal fourths');
});

test('Big Day: nine rooms, a voice note between each, and no test words in what Almo says', () => {
  assert.equal(ROOMS.length, 9);
  for (const r of ROOMS) assert.ok(r.dadi, r.title);
  assert.equal(EPISODES.length, ROOMS.length, 'every room is built');
  for (const [i, e] of EPISODES.entries()) {
    assert.equal(e.rounds.length, 3, `room ${i + 1}: three rounds`);
    assert.equal(e.wins.length, e.rounds.length, `room ${i + 1}: a win line a round`);
    assert.ok(e.hints.length >= 2, `room ${i + 1}: hints that grow`);
    assert.ok(e.mistake.retry, `room ${i + 1}: the child must catch Almo's mistake`);
  }
  for (const line of bigDayLines()) assert.doesNotMatch(line, /\b(wrong|lesson|chapter|test|marks)\b/i, line);
});

test("each room's game rounds can be won", () => {
  assert.equal(CUTTER_ROUNDS.length, EPISODES[0]!.rounds.length);
  assert.equal(QUILT_ROUNDS.length, EPISODES[1]!.rounds.length);
  for (const r of QUILT_ROUNDS) {
    assert.ok(r.n > 0 && r.n < r.d && r.d % r.cols === 0, `${r.n}/${r.d}`);
    if (r.kind === 'read') assert.equal(r.cards!.filter(([n, d]) => n === r.n && d === r.d).length, 1, 'one right card');
  }
  assert.equal(PEG_ROUNDS.length, EPISODES[2]!.rounds.length);
  // every thing to peg sits exactly on a tick of its line
  for (const r of [...PEG_ROUNDS, PEG_BOSS])
    for (const t of r.things) assert.equal(Array.from({ length: r.max * r.per + 1 }, (_, i) => i).filter((i) => onFraction(i, r.per, t.n, t.d)).length, 1, `${t.n}/${t.d}`);
  assert.equal(TWIN_ROUNDS.length, EPISODES[3]!.rounds.length);
  for (const r of TWIN_ROUNDS) {
    if (r.kind === 'match') assert.ok(r.slices.some((sl) => (r.of[0] * sl) % r.of[1] === 0), `${r.of} can be matched`);
    else assert.ok(gcd(...r.of) > 1, 'something to shrink');
  }
  assert.ok(twins([2, 4], [4, 8]) && !twins([3, 4], [1, 2]));
  assert.ok(TWIN_BOSS.cards.some((c) => twins(c, TWIN_BOSS.of)) && TWIN_BOSS.cards.some((c) => !twins(c, TWIN_BOSS.of)));
  assert.equal(SIP_ROUNDS.length, EPISODES[4]!.rounds.length);
  for (const [a, b] of SIP_ROUNDS) assert.ok(more(a, b) !== more(b, a), `${a} and ${b} differ`);
  assert.equal(new Set(SIP_BOSS.map(([n, d]) => n / d)).size, SIP_BOSS.length, 'four different amounts');
  assert.equal(MATTRESS_ROUNDS.length, EPISODES[5]!.rounds.length);
  for (const r of MATTRESS_ROUNDS) assert.equal(rightCards(r).length, 1, `${r.cousins} cousins: one right card`);
  assert.equal(rightCards(MATTRESS_BOSS).length, 2, 'the big job: two right cards');
  assert.equal(HALWA_ROUNDS.length, EPISODES[6]!.rounds.length);
  for (const r of [...HALWA_ROUNDS, HALWA_BOSS]) {
    if (r.kind === 'fill') {
      const total = r.parts.reduce((s, [, p]) => s + eighths(p), 0);
      assert.ok(Number.isInteger(total) && total <= 8, 'fits the one-cup jug in eighths');
    } else assert.equal(r.cards.filter((c) => eighths(c) === eighths(r.start) - eighths(r.spill)).length, 1, 'one right card');
  }
  assert.equal(POT_ROUNDS.length, EPISODES[7]!.rounds.length);
  for (const r of [...POT_ROUNDS, POT_BOSS]) assert.ok(r.total % r.d === 0 && r.groups.includes(r.d) && r.groups.every((g) => r.total % g === 0), `${r.thing}: equal groups`);
  assert.equal(POT_BOSS.counts!.filter((c) => c === (POT_BOSS.total / POT_BOSS.d) * POT_BOSS.n).length, 1);
  assert.equal(HUNT_ROUNDS.length, EPISODES[8]!.rounds.length);
  for (const r of HUNT_ROUNDS) if (r.kind === 'card') assert.equal(r.cards.filter((c) => twins(c, r.right)).length, 1, r.note);
  for (const q of DINNER_QUESTIONS) assert.ok(q.answers.includes(q.right), q.ask);
  assert.ok(more([2, 3], [3, 5]));
  const white = QUILT_BOSS.d - QUILT_BOSS.yellow - QUILT_BOSS.red;
  assert.equal(QUILT_BOSS.cards.filter(([n, d]) => n === white && d === QUILT_BOSS.d).length, 1);
});

test('the finale asks first about what the child missed most', () => {
  assert.equal(ROOM_IDEA.length, 9);
  assert.deepEqual(byMisses(DINNER_QUESTIONS, {}).map((q) => q.misconception), DINNER_QUESTIONS.map((q) => q.misconception));
  assert.equal(byMisses(DINNER_QUESTIONS, { 'add-tops': 3, 'numerator-only': 1 })[0]!.misconception, 'add-tops');
  assert.equal(byMisses(DINNER_QUESTIONS, { 'add-tops': 3, 'numerator-only': 1 })[1]!.misconception, 'numerator-only');
});
