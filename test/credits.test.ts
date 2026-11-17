import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creditLedger, creditsLeft } from '../src/lib/credits';

test('creditsLeft: packs add up; ended classes since the first pack use one each', () => {
  const now = new Date('2026-11-12T12:00:00Z');
  const packs = [
    { classes: 4, createdAt: new Date('2026-11-01T00:00:00Z') },
    { classes: 2, createdAt: new Date('2026-11-10T00:00:00Z') },
  ];
  const classes = [
    { status: 'SCHEDULED', scheduledAt: new Date('2026-10-30T10:00:00Z') }, // before the first pack
    { status: 'SCHEDULED', scheduledAt: new Date('2026-11-02T10:00:00Z') },
    { status: 'COMPLETED', scheduledAt: new Date('2026-11-05T10:00:00Z') },
    { status: 'CANCELLED', scheduledAt: new Date('2026-11-06T10:00:00Z') },
    { status: 'SCHEDULED', scheduledAt: new Date('2026-11-12T11:30:00Z') }, // not ended yet
  ];
  assert.deepEqual(creditsLeft(packs, classes, now), { bought: 6, used: 2, left: 4 });
  assert.equal(creditsLeft([], classes, now), null);
});

test('creditLedger: packs and used classes, newest first, with the balance after each', () => {
  const now = new Date('2026-11-12T12:00:00Z');
  const b = { name: 'Maths 1:1' };
  const rows = creditLedger(
    [{ classes: 2, createdAt: new Date('2026-11-01T00:00:00Z'), note: 'paid Nov' }],
    [
      { status: 'SCHEDULED', scheduledAt: new Date('2026-10-30T10:00:00Z'), batch: b }, // before the pack
      { status: 'COMPLETED', scheduledAt: new Date('2026-11-02T10:00:00Z'), batch: b },
      { status: 'CANCELLED', scheduledAt: new Date('2026-11-03T10:00:00Z'), batch: b },
    ],
    now,
  );
  assert.deepEqual(rows.map((r) => [r.change, r.left, r.label]), [
    [-1, 1, 'Class · Maths 1:1'],
    [2, 2, 'Pack added · paid Nov'],
  ]);
});

test('creditsLeft: minus packs are adjustments; the rules can skip absent and not-started classes', () => {
  const now = new Date('2026-11-12T12:00:00Z');
  const packs = [
    { classes: 10, createdAt: new Date('2026-11-01T00:00:00Z') },
    { classes: -1, createdAt: new Date('2026-11-03T00:00:00Z') }, // late cancellation
  ];
  const at = new Date('2026-11-05T10:00:00Z');
  const classes = [
    { status: 'COMPLETED', scheduledAt: at },
    { status: 'COMPLETED', scheduledAt: at, absent: true },
    { status: 'SCHEDULED', scheduledAt: at, notStarted: true },
  ];
  const all = { chargeAbsent: true, chargeNotStarted: true, familyAlert: false };
  assert.deepEqual(creditsLeft(packs, classes, now, all), { bought: 10, used: 4, left: 6 });
  assert.deepEqual(creditsLeft(packs, classes, now, { ...all, chargeAbsent: false }), { bought: 10, used: 3, left: 7 });
  assert.deepEqual(creditsLeft(packs, classes, now, { ...all, chargeAbsent: false, chargeNotStarted: false }), { bought: 10, used: 2, left: 8 });
});

test('creditLedger: adjustments and skipped classes show, skipped ones as 0', () => {
  const now = new Date('2026-11-12T12:00:00Z');
  const b = { name: 'Maths 1:1' };
  const rows = creditLedger(
    [
      { classes: 3, createdAt: new Date('2026-11-01T00:00:00Z'), note: null },
      { classes: -1, createdAt: new Date('2026-11-02T00:00:00Z'), note: 'Late cancellation' },
    ],
    [{ status: 'COMPLETED', scheduledAt: new Date('2026-11-03T10:00:00Z'), batch: b, absent: true }],
    now,
    { chargeAbsent: false, chargeNotStarted: true, familyAlert: false },
  );
  assert.deepEqual(rows.map((r) => [r.change, r.left, r.label]), [
    [0, 2, 'Class · Maths 1:1 (absent, not charged)'],
    [-1, 2, 'Adjusted · Late cancellation'],
    [3, 3, 'Pack added'],
  ]);
});
