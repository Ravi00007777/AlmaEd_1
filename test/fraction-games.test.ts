import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, fractionWords, gameLines, jumpTicks, sharePieces } from '../src/lib/fraction-games';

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
    }
  }
  const lines = gameLines();
  assert.equal(new Set(lines).size, lines.length, 'no line twice');
  for (const l of lines) assert.ok(!/undefined|NaN|\d+th\b|[.!?] [a-z]|\bone (hops|slices|groups|pieces)\b/.test(l), l);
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
