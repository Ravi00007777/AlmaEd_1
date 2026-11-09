import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSession, readSession } from '../src/lib/parent-token';

test('parent session: round trip, forgery, other secret, expiry', () => {
  const now = Date.UTC(2026, 10, 10);
  const s = makeSession('par_1', 'secret', now);
  assert.equal(readSession(s, 'secret', now), 'par_1');
  assert.equal(readSession(s.replace('par_1', 'par_2'), 'secret', now), null);
  assert.equal(readSession(s, 'other', now), null);
  assert.equal(readSession(s, 'secret', now + 31 * 864e5), null);
  assert.equal(readSession(undefined, 'secret', now), null);
  assert.equal(readSession('junk', 'secret', now), null);
});
