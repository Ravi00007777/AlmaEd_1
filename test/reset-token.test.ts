import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createResetToken, isValidResetToken, resetTokenUserId, RESET_TTL_MS } from '../src/lib/reset-token';

const now = 1_800_000_000_000;

test('a fresh token is valid for its user and hash', () => {
  const token = createResetToken('u1', 'hashA', 'secret', now);
  assert.equal(resetTokenUserId(token), 'u1');
  assert.equal(isValidResetToken(token, 'hashA', 'secret', now + 1000), true);
});

test('a token stops working once used, expired, tampered or signed with another secret', () => {
  const token = createResetToken('u1', 'hashA', 'secret', now);
  assert.equal(isValidResetToken(token, 'hashB', 'secret', now), false); // password already changed
  assert.equal(isValidResetToken(token, 'hashA', 'secret', now + RESET_TTL_MS + 1), false);
  assert.equal(isValidResetToken(token.replace('u1.', 'u2.'), 'hashA', 'secret', now), false);
  assert.equal(isValidResetToken(token, 'hashA', 'other', now), false);
  assert.equal(isValidResetToken('garbage', 'hashA', 'secret', now), false);
});

test('an account without a password (Google sign-in) can still get a link', () => {
  const token = createResetToken('u3', null, 'secret', now);
  assert.equal(isValidResetToken(token, null, 'secret', now), true);
});
