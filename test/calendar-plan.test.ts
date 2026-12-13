import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { MAIN, WINDOW_DAYS, calendarWiped, googleEdit, missingEvents, plan, type Have, type Want, drift } from '../src/lib/calendar-plan';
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
  // stamp: the start AlmaEd last wrote into the event.
  const edit = (change: Partial<{ cancelled: boolean; start: Date | null; stamp: Date | null }>, c: typeof cls | null = cls) =>
    googleEdit({ cancelled: false, start: at(120), stamp: at(120), ...change }, c, now);

  assert.deepEqual(edit({ cancelled: true }), { kind: 'cancel' });
  assert.deepEqual(edit({ cancelled: true, stamp: null }), { kind: 'cancel' }); // Google sends a deleted event bare
  assert.deepEqual(edit({ start: at(180) }), { kind: 'move', to: at(180) });
  assert.equal(edit({}), null); // same time: the title or such changed
  assert.deepEqual(edit({ start: at(-30) }), { kind: 'restore' }); // into the past
  assert.deepEqual(edit({ start: null }), { kind: 'restore' }); // made all-day
  assert.equal(edit({ cancelled: true }, { ...cls, status: 'CANCELLED' }), null);
  assert.equal(edit({ cancelled: true }, { ...cls, live: false }), null); // batch archived
  assert.equal(edit({ cancelled: true }, { ...cls, scheduledAt: at(-90) }), null); // already over
  assert.equal(edit({ cancelled: true }, null), null);
});

test('AlmaEd\'s own writes coming back from Google never move a class, however late', () => {
  const cls = { status: 'SCHEDULED', scheduledAt: at(240), live: true };
  const edit = (change: { start: Date | null; stamp: Date | null }) => googleEdit({ cancelled: false, ...change }, cls, now);
  // AlmaEd's write, echoed: start = stamp = the class's time.
  assert.equal(edit({ start: at(240), stamp: at(240) }), null);
  // The class moved in AlmaEd (to +240) and that push hasn't gone yet; someone retitles the old
  // event in Google. Its start is still what AlmaEd wrote, so the class is not moved back to +120.
  assert.equal(edit({ start: at(120), stamp: at(120) }), null);
  // An event from before stamps: left alone until the next push stamps it.
  assert.equal(edit({ start: at(180), stamp: null }), null);
  // Dragged in Google: start differs from the stamp.
  assert.deepEqual(edit({ start: at(300), stamp: at(240) }), { kind: 'move', to: at(300) });
  // Dragged onto the time AlmaEd already moved it to: nothing to do.
  assert.equal(edit({ start: at(240), stamp: at(120) }), null);
});

test('AlmaEd deleting a class\'s event itself (moved past the window) is never a cancel', () => {
  const day = 24 * 60;
  const far = { status: 'SCHEDULED', scheduledAt: at(WINDOW_DAYS * day + 60), live: true };
  // A push landing between AlmaEd's Google delete and its row going: put back, which the next
  // push undoes by deleting the unwanted event again. Never cancelled, never emailed.
  assert.deepEqual(googleEdit({ cancelled: true, start: null, stamp: null }, far, now), { kind: 'restore' });
  // A day's margin before the window's end, as the window moves on between push and pull.
  const edge = { ...far, scheduledAt: at((WINDOW_DAYS - 1) * day + 5) };
  assert.deepEqual(googleEdit({ cancelled: true, start: null, stamp: null }, edge, now), { kind: 'restore' });
  // AlmaEd's own write of such an event coming back is left alone (no put-back loop).
  assert.equal(googleEdit({ cancelled: false, start: far.scheduledAt, stamp: far.scheduledAt }, far, now), null);
  // Well inside the window, a delete is the admin's.
  const inside = { ...far, scheduledAt: at((WINDOW_DAYS - 2) * day) };
  assert.deepEqual(googleEdit({ cancelled: true, start: null, stamp: null }, inside, now), { kind: 'cancel' });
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
  // 156 dates of one repeating event deleted together: one event ended or deleted, not the calendar going.
  const dates = Array.from({ length: 156 }, (_, i) => `milind_2027${String(1 + (i % 12)).padStart(2, '0')}${String(1 + (i % 28)).padStart(2, '0')}T143000Z`);
  assert.equal(calendarWiped(dates.map(del), new Set(dates)), false);
  // Four repeating events at once still counts as the calendar going.
  const four = ['a', 'b', 'c', 'd'].map((s) => `${s}_20271210T143000Z`);
  assert.equal(calendarWiped(four.map(del), new Set(four)), true);
});

test('a main calendar loses a class\'s event only when that class is cancelled, removed or deleted', () => {
  const main = (classId: string, cls: Have['cls']): Have => ({ ...row(classId, cls), calendarId: MAIN });
  const ops = plan(
    [],
    [
      // Not wanted any more, but still a class: batch archived, past the window, admin's role changed.
      main('archived', { status: 'SCHEDULED', scheduledAt: at(60 * 24 * 90), batchId: 'b' }),
      main('cancelled', { status: 'CANCELLED', scheduledAt: at(60), batchId: 'b' }),
      main('removed', { status: 'REMOVED', scheduledAt: at(60), batchId: 'b' }),
      main('gone', null),
    ],
    now,
  );
  assert.deepEqual(kinds(ops), ['delete:cancelled', 'delete:removed', 'delete:gone']);
});

test('in a main calendar a delete of a class months ahead is the admin\'s: only that class is cancelled', () => {
  const far = { status: 'SCHEDULED', scheduledAt: at(60 * 24 * 120), live: true };
  assert.deepEqual(googleEdit({ cancelled: true, start: null, stamp: null }, far, now, Infinity), { kind: 'cancel' });
  // And a drag months ahead moves it.
  assert.deepEqual(
    googleEdit({ cancelled: false, start: at(60 * 24 * 121), stamp: far.scheduledAt }, far, now, Infinity),
    { kind: 'move', to: at(60 * 24 * 121) },
  );
});

test('a full list shows which class events went: one date of a series, a single event, a whole series', () => {
  const items = [
    { id: 'series1', cancelled: false }, // a weekly series, its dates not listed one by one
    { id: 'series1_20261013T120000Z', cancelled: true }, // one date of it deleted
    { id: 'series1_20261020T130000Z', cancelled: false }, // one date of it moved
    { id: 'single1', cancelled: false },
  ];
  const rows = [
    'series1_20261006T120000Z', // an untouched date: the series stands for it
    'series1_20261013T120000Z', // deleted
    'series1_20261020T130000Z', // moved, still there
    'single1',
    'single2', // gone
    'series2_20261006T120000Z', // its whole series gone
  ];
  assert.deepEqual(missingEvents(rows, items), ['series1_20261013T120000Z', 'single2', 'series2_20261006T120000Z']);
});

test('drift: the daily check applies only what changed in Google, and rewrites what AlmaEd still has to write', () => {
  const at = new Date('2026-12-15T15:45:00Z');
  const later = new Date('2026-12-15T16:30:00Z');
  assert.equal(drift({ cancelled: false, start: at, stamp: at }, at), 'same');
  assert.equal(drift({ cancelled: false, start: later, stamp: at }, at), 'apply'); // dragged in Google, missed by the pull
  assert.equal(drift({ cancelled: true, start: null, stamp: null }, at), 'apply'); // deleted in Google
  assert.equal(drift({ cancelled: false, start: at, stamp: at }, later), 'rewrite'); // moved in AlmaEd, not written yet
  assert.equal(drift({ cancelled: false, start: later, stamp: null }, at), 'rewrite'); // never stamped
});
