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

test('Half or Not and Make a Whole', async () => {
  const { halfAnswer, wholeMissing, GAME_BREAKS, FINAL_GAME } = await import('../src/lib/fraction-games');
  assert.equal(halfAnswer({ n: 5, d: 8, ref: 'half' }), 'more');
  assert.equal(halfAnswer({ n: 3, d: 6, ref: 'half' }), 'equal');
  assert.equal(halfAnswer({ n: 2, d: 5, ref: 'half' }), 'less');
  assert.equal(halfAnswer({ n: 8, d: 6, ref: 'one' }), 'more');
  assert.equal(wholeMissing({ n: 3, d: 8 }), 5);
  for (const g of GAMES.filter((x) => x.id === 'half')) for (const r of g.rounds) if (r.ref === 'half') assert.equal(r.d % 2, 0, 'half of the parts is whole parts');
  for (const g of GAMES.filter((x) => x.id === 'whole')) for (const r of g.rounds) assert.ok(r.n < r.d && r.d <= 8, 'something left to finish, and few enough buttons');
  assert.ok(!Object.values(GAME_BREAKS).includes(FINAL_GAME), 'the final game is its own');
});

test('a doubt gets the game that fits it', async () => {
  const { gameForDoubt } = await import('../src/lib/fraction-games');
  assert.equal(gameForDoubt('which is bigger 2/3 or 3/5'), 'compare');
  assert.equal(gameForDoubt('why is 1/2 the same as 2/4? equivalent fractions'), 'twins');
  assert.equal(gameForDoubt('what is an improper fraction'), 'jump');
  assert.equal(gameForDoubt('is 5/8 more than half'), 'half');
  assert.equal(gameForDoubt('how many pieces are left to make a whole'), 'whole');
  assert.equal(gameForDoubt('what is 1/3 of 12 sweets in a group'), 'share');
  assert.equal(gameForDoubt('what is a fraction'), 'pizza');
});

test('the AI general class has a game after each of its topics, all seven games', async () => {
  const { GENERAL_TOPIC_GAMES } = await import('../src/lib/fraction-games');
  const lesson = JSON.parse(require('node:fs').readFileSync('content/class5-fractions/lesson.json', 'utf8')) as { topics: { id: string }[] };
  assert.deepEqual(Object.keys(GENERAL_TOPIC_GAMES).sort(), lesson.topics.map((t) => t.id).sort());
  assert.deepEqual([...new Set(Object.values(GENERAL_TOPIC_GAMES))].sort(), GAMES.map((g) => g.id).sort());
});

test('every game is played in the Fractions video class (a break, the last game or an example)', async () => {
  const { GAME_BREAKS, FINAL_GAME, EXAMPLE_GAMES } = await import('../src/lib/fraction-games');
  const inClass = new Set([...Object.values(GAME_BREAKS), FINAL_GAME, ...Object.values(EXAMPLE_GAMES).map((e) => e.game)]);
  for (const g of GAMES) assert.ok(inClass.has(g.id), `${g.title} is not in the Fractions class`);
});
