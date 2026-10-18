import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canStart, canView, clampMinutes, cronAuthorized, nextStatus, playable, startDecision, youtubeTitle } from '../src/lib/recording-status';

const endsAt = new Date('2026-10-18T10:00:00Z');
const before = new Date('2026-10-18T10:20:00Z'); // inside the 30-minute grace
const after = new Date('2026-10-18T10:31:00Z');
const rec = (status: 'CREATED' | 'LIVE' = 'CREATED') => ({ status, endsAt });

test('nextStatus: every branch', () => {
  assert.equal(nextStatus(rec('LIVE'), undefined, before), 'LIVE', 'no video yet: keep');
  assert.equal(nextStatus(rec(), undefined, after), 'MISSING', 'deleted video after grace');
  assert.equal(nextStatus(rec(), { privacyStatus: 'public', actualEndTime: 'x' }, before), 'PRIVACY_WARNING');
  assert.equal(nextStatus(rec(), { privacyStatus: 'unlisted', actualStartTime: 'a', actualEndTime: 'b' }, after), 'RECORDED');
  assert.equal(nextStatus(rec(), { privacyStatus: 'unlisted', actualStartTime: 'a' }, after), 'LIVE');
  assert.equal(nextStatus(rec(), { privacyStatus: 'unlisted' }, before), 'CREATED');
  assert.equal(nextStatus(rec(), { privacyStatus: 'unlisted' }, after), 'MISSING');
});

test('teacher B cannot start teacher A’s class; admin can', () => {
  const cls = { teacherId: 'teacherA' };
  assert.equal(canStart({ id: 'teacherA', role: 'TEACHER' }, cls), true);
  assert.equal(canStart({ id: 'teacherB', role: 'TEACHER' }, cls), false);
  assert.equal(canStart({ id: 'admin', role: 'ADMIN' }, cls), true);
  assert.equal(canStart({ id: 'teacherA', role: 'STUDENT' }, cls), false);
});

test('a student cannot read another batch’s recording', () => {
  const r = { teacherId: 'teacherA', studentIds: ['s1'] };
  assert.equal(canView({ id: 's1', role: 'STUDENT' }, r), true);
  assert.equal(canView({ id: 's2', role: 'STUDENT' }, r), false);
  assert.equal(canView({ id: 'teacherB', role: 'TEACHER' }, r), false);
  assert.equal(canView({ id: 'teacherA', role: 'TEACHER' }, r), true);
  assert.equal(canView({ id: 'x', role: 'ADMIN' }, r), true);
  // A student id that happens to equal the teacher id grants nothing.
  assert.equal(canView({ id: 'teacherA', role: 'STUDENT' }, r), false);
});

test('only live, recorded and privacy-warning recordings hand out the video id', () => {
  assert.deepEqual(['CREATED', 'LIVE', 'RECORDED', 'MISSING', 'PRIVACY_WARNING'].map((s) => playable(s as never)), [false, true, true, false, true]);
});

test('startDecision: idempotent, 409 on recorded, recreate missing, reclaim stale', () => {
  const now = new Date('2026-10-18T10:00:00Z');
  const t = (ms: number) => new Date(now.getTime() - ms);
  assert.equal(startDecision(null, now), 'create');
  assert.equal(startDecision({ status: 'CREATED', videoId: 'v', checkedAt: t(0), createdAt: t(0) }, now), 'reuse');
  assert.equal(startDecision({ status: 'LIVE', videoId: 'v', checkedAt: t(0), createdAt: t(0) }, now), 'reuse');
  assert.equal(startDecision({ status: 'RECORDED', videoId: 'v', checkedAt: t(0), createdAt: t(0) }, now), 'recorded');
  assert.equal(startDecision({ status: 'MISSING', videoId: 'v', checkedAt: t(0), createdAt: t(0) }, now), 'recreate');
  assert.equal(startDecision({ status: 'PRIVACY_WARNING', videoId: 'v', checkedAt: t(0), createdAt: t(0) }, now), 'recreate');
  assert.equal(startDecision({ status: 'CREATED', videoId: null, checkedAt: t(5e3), createdAt: t(5e3) }, now), 'busy', 'double click');
  assert.equal(startDecision({ status: 'CREATED', videoId: null, checkedAt: t(3 * 60e3), createdAt: t(3 * 60e3) }, now), 'recreate');
});

test('cronAuthorized fails closed', () => {
  assert.equal(cronAuthorized('Bearer s3cret', 's3cret'), true);
  assert.equal(cronAuthorized('Bearer wrong', 's3cret'), false);
  assert.equal(cronAuthorized(null, 's3cret'), false);
  assert.equal(cronAuthorized('Bearer undefined', undefined), false);
  assert.equal(cronAuthorized('Bearer ', ''), false);
});

test('clampMinutes and an anonymous title', () => {
  assert.equal(clampMinutes(undefined), 60);
  assert.equal(clampMinutes(1), 5);
  assert.equal(clampMinutes(9999), 480);
  assert.equal(clampMinutes('90'), 60);
  assert.equal(youtubeTitle('cabc', new Date('2026-10-18T20:00:00Z')), 'AlmaED cabc 2026-10-19', 'date in IST');
});
