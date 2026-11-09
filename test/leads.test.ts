import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizePhone, waLink } from '../src/lib/leads';

test('leads: phone numbers become digits with country code', () => {
  assert.equal(normalizePhone('98765 43210'), '919876543210');
  assert.equal(normalizePhone('098765-43210'), '919876543210');
  assert.equal(normalizePhone('+91 98765 43210'), '919876543210');
  assert.equal(normalizePhone('+971 50 123 4567'), '971501234567');
  assert.equal(normalizePhone('12345'), null);
  assert.equal(waLink('919876543210', 'Hi'), 'https://wa.me/919876543210?text=Hi');
});
