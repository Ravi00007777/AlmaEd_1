import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isReferralCode, makeReferralCode } from '../src/lib/referral';

test('referral codes: name head plus 4 unambiguous characters', () => {
  assert.equal(makeReferralCode('Priyanka Sharma', () => 0), 'PRIYAAAAA');
  assert.equal(makeReferralCode('  ', () => 31), 'ALMA9999');
  const code = makeReferralCode('Ravi');
  assert.match(code, /^RAVI[A-HJ-NP-Z2-9]{4}$/);
  assert.ok(isReferralCode(code));
  assert.ok(!isReferralCode('abc'));
});
