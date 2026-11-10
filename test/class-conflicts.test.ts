import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conflicts } from '../src/lib/class-conflicts';

test('conflicts: same teacher within an hour; a substitute counts for who takes it', () => {
  const c = (id: string, at: string, teacherId: string, takenById: string | null = null) => ({ id, scheduledAt: new Date(at), takenById, batch: { teacherId } });
  const pairs = conflicts([
    c('a', '2026-11-12T12:00:00Z', 't1'),
    c('b', '2026-11-12T12:30:00Z', 't1'), // clashes with a
    c('c', '2026-11-12T13:00:00Z', 't1'), // starts as a ends: fine with a, clashes with b
    c('d', '2026-11-12T12:15:00Z', 't2'), // other teacher
    c('e', '2026-11-12T12:20:00Z', 't2', 't3'), // taken by t3, so no clash with d
  ]);
  assert.deepEqual(pairs.map(([x, y]) => `${x.id}-${y.id}`), ['a-b', 'b-c']);
});
