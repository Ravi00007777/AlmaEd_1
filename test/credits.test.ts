import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creditsLeft } from '../src/lib/credits';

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
