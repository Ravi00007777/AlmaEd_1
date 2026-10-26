import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, compareAnswer, fractionWords, gameLines, jumpTicks, sharePieces } from '../src/lib/fraction-games';

test('fraction games: rounds are fair and every line reads right', () => {
  assert.equal(fractionWords(3, 8), 'three eighths');
  assert.equal(fractionWords(1, 2), 'one half');
  for (const g of GAMES) {
    assert.ok(g.rounds.length >= 3, g.id);
    for (const r of g.rounds) {
      assert.ok(r.n >= 1 && r.d >= 2, `${g.id} ${r.n}/${r.d}`);
      if (g.id === 'share') assert.ok(Number.isInteger(sharePieces(r)) && Number.isInteger(r.pieces! / r.d), `share ${r.n}/${r.d} of ${r.pieces}`);
      if (g.id === 'pizza') assert.ok(r.n <= r.d, 'a pizza serves at most the whole');
      if (g.id === 'jump') assert.ok(r.n <= jumpTicks(r), 'the ant can reach it');
      if (g.id === 'compare') assert.ok(r.other && compareAnswer(r), 'two fractions to compare');
      if (g.id === 'twins') assert.equal(r.choices!.filter(([a, b]) => a * r.d === r.n * b).length, 1, 'exactly one twin');
    }
  }
  const lines = gameLines();
  assert.equal(new Set(lines).size, lines.length, 'no line twice');
  for (const l of lines) assert.ok(!/undefined|NaN|\d+th\b|[.!?] [a-z]|\bone (hops|slices|groups|pieces)\b|\bis one pieces\b/.test(l), l);
});

test('game breaks follow a real lesson part, with a next part to come back to', async () => {
  const { GAME_BREAKS, BREAK_ROUNDS } = await import('../src/lib/fraction-games');
  const { FRACTIONS_CLASS } = await import('../src/components/landing/lessons');
  const plan = FRACTIONS_CLASS.plan!;
  for (const [part, id] of Object.entries(GAME_BREAKS)) {
    assert.ok(Number(part) < plan.length - 1, `part ${part} has a part after it`);
    assert.ok(GAMES.some((g) => g.id === id && g.rounds.length >= BREAK_ROUNDS), id);
  }
});

test("the examples a child plays are the teacher's own, one a part, and never on a game break", async () => {
  const { EXAMPLE_GAMES, GAME_BREAKS, jumpTicks, sharePieces } = await import('../src/lib/fraction-games');
  const { FRACTIONS_CLASS } = await import('../src/components/landing/lessons');
  const plan = FRACTIONS_CLASS.plan!;
  const breakSteps = Object.keys(GAME_BREAKS).map((p) => plan[Number(p) + 1]!.from);
  const parts = new Set<number>();
  for (const [step, { game, round }] of Object.entries(EXAMPLE_GAMES)) {
    const s = FRACTIONS_CLASS.steps[Number(step)]!;
    assert.ok(s.pics?.some((p) => p.shaded / p.parts === round.n / round.d), `step ${step} shows ${round.n}/${round.d}`);
    assert.ok(!breakSteps.includes(Number(step) + 1), `step ${step} doesn't share its pause with a game break`);
    parts.add(plan.findLastIndex((p) => p.from <= Number(step)));
    if (game === 'share') assert.ok(Number.isInteger(sharePieces(round)));
    if (game === 'jump') assert.ok(round.n <= jumpTicks(round));
    if (game === 'pizza') assert.ok([2, 3, 4, 6, 8].includes(round.d) && round.n <= round.d);
  }
  assert.equal(parts.size, Object.keys(EXAMPLE_GAMES).length, 'one example a part');
});

test('Bigger or Smaller and Fraction Twins pick the right answer', async () => {
  const { compareAnswer, twinOf } = await import('../src/lib/fraction-games');
  assert.equal(compareAnswer({ n: 1, d: 2, other: [1, 3] }), 'first');
  assert.equal(compareAnswer({ n: 2, d: 5, other: [4, 5] }), 'second');
  assert.equal(compareAnswer({ n: 2, d: 4, other: [1, 2] }), 'same');
  assert.equal(twinOf({ n: 3, d: 4, choices: [[3, 8], [4, 6], [6, 8]] }), 2);
});
