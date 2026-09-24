import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tempPassword } from '../src/lib/temp-password';

test('temporary passwords are 12 unambiguous characters and differ each time', () => {
  const a = tempPassword();
  assert.match(a, /^[a-km-np-zA-HJ-NP-Z2-9]{12}$/);
  assert.notEqual(a, tempPassword());
});
