import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UPI_ID, formatRupees, upiPayLink } from '../src/lib/upi';

test('UPI IDs: name@bank passes, anything else does not', () => {
  for (const ok of ['almaed@okicici', '9876543210@ybl', 'ravi.kumar-1@paytm']) assert.match(ok, UPI_ID);
  for (const bad of ['almaed', '@ybl', 'a b@ybl', 'x@1bank', 'almaed@ok icici']) assert.doesNotMatch(bad, UPI_ID);
});

test('the pay link carries the UPI ID, amount in rupees and a short note', () => {
  const url = new URL(upiPayLink('almaed@okicici', 1500, 'Aarav October fees'));
  assert.equal(url.protocol, 'upi:');
  assert.equal(url.searchParams.get('pa'), 'almaed@okicici');
  assert.equal(url.searchParams.get('am'), '1500.00');
  assert.equal(url.searchParams.get('cu'), 'INR');
  assert.equal(url.searchParams.get('tn'), 'Aarav October fees');
});

test('amounts read the Indian way', () => {
  assert.equal(formatRupees(150000), '₹1,50,000');
  assert.equal(formatRupees(499.5), '₹499.5');
});
