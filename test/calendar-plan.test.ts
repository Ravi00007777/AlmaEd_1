import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { calendarWiped, googleEdit, plan, type Have, type Want } from '../src/lib/calendar-plan';
import { seal, unseal } from '../src/lib/token-seal';

const now = new Date('2026-10-06T12:00:00Z');
const at = (min: number) => new Date(now.getTime() + min * 60e3);
const want = (classId: string, min: number, hash = 'h', ended = false): Want => ({
  key: `${classId}:u`, classId, batchId: 'b', userId: 'u', calendarId: 'cal', scheduledAt: at(min), ended, event: {}, hash,
});
const row = (classId: string, cls: Have['cls'], hash = 'h'): Have => ({
  id: `r-${classId}`, classId, userId: 'u', calendarId: 'cal', eventId: `e-${classId}`, hash, cls,
});
const kinds = (ops: ReturnType<typeof plan>) =>
  ops.map((o) => `${o.kind}:${o.kind === 'create' ? o.want.classId : o.row.classId}`);

test('a class that has started or ended is kept, not deleted', () => {
  const started = row('a', { status: 'SCHEDULED', scheduledAt: at(-10), batchId: 'b' });
  const ended = row('b', { status: 'SCHEDULED', scheduledAt: at(-120), batchId: 'b' });
  const markedEnded = row('c', { status: 'COMPLETED', scheduledAt: at(-5), batchId: 'b' });
  // "started" is mid-class and still wanted; the other two dropped out of the window.
  assert.deepEqual(kinds(plan([want('a', -10)], [started, ended, markedEnded], now)), []);
});

test('cancelled, removed, deleted and unwanted future classes are deleted first', () => {
  const ops = plan(
    [want('new', 60), want('moved', 30, 'h2')],
    [
      row('moved', { status: 'SCHEDULED', scheduledAt: at(30), batchId: 'b' }),
      row('cancelled', { status: 'CANCELLED', scheduledAt: at(-200), batchId: 'b' }),
      row('removed', { status: 'REMOVED', scheduledAt: at(100), batchId: 'b' }),
      row('gone', null),
      row('left-batch', { status: 'SCHEDULED', scheduledAt: at(300), batchId: 'b' }),
    ],
    now,
  );
  assert.deepEqual(kinds(ops), ['delete:cancelled', 'delete:removed', 'delete:gone', 'delete:left-batch', 'put:moved', 'create:new']);
});

test('ended classes are never created, only relabelled, and last', () => {
  const ops = plan(
    [want('old', -90, 'ended', true), want('missing', -90, 'ended', true), want('soon', 10)],
    [row('old', { status: 'SCHEDULED', scheduledAt: at(-90), batchId: 'b' })],
    now,
  );
  assert.deepEqual(kinds(ops), ['create:soon', 'put:old']);
});

test('sealed tokens round-trip and reject tampering', () => {
  const key = randomBytes(32);
  const sealed = seal('1//refresh-token', key);
  assert.equal(unseal(sealed, key), '1//refresh-token');
  const bad = Buffer.from(sealed, 'base64');
  bad[bad.length - 1]! ^= 1;
  assert.throws(() => unseal(bad.toString('base64'), key));
  assert.throws(() => unseal(sealed, randomBytes(32)));
});

test('an edit in Google: deleted cancels, dragged moves, AlmaEd\'s own writes and past moves do not', () => {
  const cls = { status: 'SCHEDULED', scheduledAt: at(120), live: true };
  const wrote = at(-60);
  const edit = (change: Partial<{ cancelled: boolean; start: Date | null; updated: Date }>, c: typeof cls | null = cls) =>
    googleEdit({ cancelled: false, start: at(120), updated: at(-1), ...change }, wrote, c, now);

  assert.deepEqual(edit({ cancelled: true }), { kind: 'cancel' });
  assert.deepEqual(edit({ cancelled: true, updated: new Date(0) }), { kind: 'cancel' }); // Google sent no time
  assert.deepEqual(edit({ start: at(180) }), { kind: 'move', to: at(180) });
  assert.equal(edit({}), null); // same time: the title or such changed
  assert.equal(edit({ start: at(180), updated: new Date(wrote.getTime() + 2000) }), null); // AlmaEd's write coming back
  assert.deepEqual(edit({ start: at(-30) }), { kind: 'restore' }); // into the past
  assert.deepEqual(edit({ start: null }), { kind: 'restore' }); // made all-day
  assert.equal(edit({ cancelled: true }, { ...cls, status: 'CANCELLED' }), null);
  assert.equal(edit({ cancelled: true }, { ...cls, live: false }), null); // batch archived
  assert.equal(edit({ cancelled: true }, { ...cls, scheduledAt: at(-90) }), null); // already over
  assert.equal(edit({ cancelled: true }, null), null);
});

test('an unchanged class whose row is for another calendar is put again, in the current one', () => {
  const cls = { status: 'SCHEDULED', scheduledAt: at(60), batchId: 'b' };
  const stale = { ...row('a', cls), calendarId: 'old-cal' };
  assert.deepEqual(kinds(plan([want('a', 60)], [stale], now)), ['put:a']);
  // Same calendar and hash: nothing to do; a row from before calendars were recorded is left alone.
  assert.deepEqual(kinds(plan([want('a', 60)], [row('a', cls)], now)), []);
  assert.deepEqual(kinds(plan([want('a', 60)], [{ ...row('a', cls), calendarId: null }], now)), []);
});

test('a calendar\'s events all reported deleted at once is not a cancel; a few by hand are', () => {
  const ours = new Set(['e1', 'e2', 'e3', 'e4', 'e5']);
  const del = (id: string) => ({ eventId: id, cancelled: true });
  assert.equal(calendarWiped([del('e1'), del('e2'), del('e3')], ours), false);
  assert.equal(calendarWiped([del('e1'), del('e2'), del('e3'), del('e4')], ours), true);
  // Only class events count: deleting an admin's own events, or moving classes, doesn't.
  assert.equal(calendarWiped([del('e1'), del('x'), del('y'), del('z'), { eventId: 'e2', cancelled: false }], ours), false);
});
