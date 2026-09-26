import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isGroupInviteLink } from '../src/lib/wa-group-link';

test('only real WhatsApp group invite links are accepted', () => {
  assert.equal(isGroupInviteLink('https://chat.whatsapp.com/Kx9Qm2LpR4tYb7Vn3Wc8Za'), true);
  assert.equal(isGroupInviteLink(' https://chat.whatsapp.com/Kx9Qm2LpR4tYb7Vn3Wc8Za/ '), true);
  assert.equal(isGroupInviteLink('https://wa.me/919876543210'), false);
  assert.equal(isGroupInviteLink('http://chat.whatsapp.com/Kx9Qm2LpR4tYb7Vn3Wc8Za'), false);
  assert.equal(isGroupInviteLink('https://chat.whatsapp.com.evil.test/abcdefghijk'), false);
});
