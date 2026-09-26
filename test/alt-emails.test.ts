import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normaliseAltEmails } from '../src/lib/alt-emails';

test('extra emails are cleaned: trimmed, lowercased, deduplicated, main email dropped', () => {
  assert.deepEqual(
    normaliseAltEmails([' Mom@Mail.com ', 'mom@mail.com', 'MAIN@x.com', 'dad@mail.com', ''], 'main@x.com'),
    { emails: ['mom@mail.com', 'dad@mail.com'] },
  );
});

test('invalid addresses and more than 3 extras are refused', () => {
  assert.match(normaliseAltEmails(['not-an-email'], 'main@x.com').error ?? '', /not a valid email/);
  assert.match(normaliseAltEmails(['a@x.com', 'b@x.com', 'c@x.com', 'd@x.com'], 'main@x.com').error ?? '', /up to 3/);
});
