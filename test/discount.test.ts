import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyDiscount } from '../src/lib/discount';

test('applyDiscount: percent or rupees off, else an error; empty means none', () => {
  assert.deepEqual(applyDiscount(2000, '10%'), { due: 1800, label: '10%' });
  assert.deepEqual(applyDiscount(2000, '₹500'), { due: 1500, label: '₹500' });
  assert.deepEqual(applyDiscount(999, '12.5 %'), { due: 874.12, label: '12.5%' });
  assert.equal(applyDiscount(2000, ' '), null);
  assert.ok('error' in applyDiscount(2000, '2000')!);
  assert.ok('error' in applyDiscount(2000, '100%')!);
  assert.ok('error' in applyDiscount(2000, 'ten')!);
});
