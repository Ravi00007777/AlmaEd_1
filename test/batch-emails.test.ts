import { test } from 'node:test';
import assert from 'node:assert/strict';
import { batchEmails, ownEmails, substituteOf } from '../src/lib/batch-emails';

const person = (id: string, email: string, altEmails: string[] = [], isActive = true) => ({ id, email, altEmails, isActive });

test('a substitute is someone active other than the batch teacher; their own addresses only', () => {
  const sub = person('s', 'Sub@x.com', ['sub@x.com', 'parent@y.com']);
  assert.equal(substituteOf({ takenBy: null, batch: { teacherId: 't' } }), null);
  assert.equal(substituteOf({ takenBy: person('t', 't@x.com'), batch: { teacherId: 't' } }), null);
  assert.equal(substituteOf({ takenBy: { ...sub, isActive: false }, batch: { teacherId: 't' } }), null);
  assert.equal(substituteOf({ takenBy: sub, batch: { teacherId: 't' } }), sub);
  assert.deepEqual(ownEmails(sub), ['sub@x.com', 'parent@y.com']);
});

test('batch emails: typed addresses win over the accounts', () => {
  const b = { teacherEmails: [], familyEmails: ['Mum@x.com'], teacher: person('t', 't@x.com', ['t2@x.com']), students: [{ student: person('a', 'a@x.com') }] };
  assert.deepEqual(batchEmails(b), { teacher: ['t@x.com', 't2@x.com'], family: ['mum@x.com'] });
});
