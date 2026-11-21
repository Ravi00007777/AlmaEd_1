import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { callbackSigned, paymentOf, referenceOf, webhookSigned } from '../src/lib/razorpay';

test('a link reference leads back to its fee request', () => {
  assert.equal(paymentOf(referenceOf('cmabc123', 1795000000000)), 'cmabc123');
});

test('only Razorpay-signed returns and webhooks count', () => {
  process.env.RAZORPAY_KEY_SECRET = 'key-secret';
  process.env.RAZORPAY_WEBHOOK_SECRET = 'hook-secret';
  const q = { linkId: 'plink_1', reference: 'cmabc123-1', status: 'paid', paymentId: 'pay_1' };
  const signature = createHmac('sha256', 'key-secret').update('plink_1|cmabc123-1|paid|pay_1').digest('hex');
  assert.equal(callbackSigned({ ...q, signature }), true);
  assert.equal(callbackSigned({ ...q, status: 'cancelled', signature }), false);
  assert.equal(callbackSigned({ ...q, signature: 'nope' }), false);
  const body = '{"event":"payment_link.paid"}';
  assert.equal(webhookSigned(body, createHmac('sha256', 'hook-secret').update(body).digest('hex')), true);
  assert.equal(webhookSigned(body, 'nope'), false);
});
