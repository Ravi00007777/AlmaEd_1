import { test } from 'node:test';
import assert from 'node:assert/strict';
import { studentRows, teacherRows, toCsv } from '../src/lib/reports';

const now = new Date('2026-11-11T12:00:00Z');
const cls = (o: Partial<Parameters<typeof teacherRows>[0][0]>) => ({
  status: 'SCHEDULED',
  scheduledAt: new Date('2026-11-10T12:00:00Z'),
  takenById: null,
  batch: { teacherId: 't1' },
  attendance: [],
  feedback: [],
  note: null,
  location: null,
  recording: null,
  health: null,
  onTime: null,
  ...o,
});

test('teacherRows: ended classes, credited to who took it, rating and attendance', () => {
  const rows = teacherRows(
    [
      cls({ attendance: [{ studentId: 's1', present: true }, { studentId: 's2', present: false }], feedback: [{ studentId: 's1', stars: 5 }, { studentId: 's2', stars: 4 }] }),
      cls({ takenById: 't2' }),
      cls({ status: 'CANCELLED' }),
      cls({ scheduledAt: new Date('2026-11-11T11:30:00Z') }), // still running
    ],
    now,
  );
  assert.deepEqual(rows.get('t1'), { classes: 1, hours: 1, rating: 4.5, ratings: 2, attendance: 50, notes: 0, recorded: 0, health: null, onTime: null });
  assert.deepEqual(rows.get('t2'), { classes: 1, hours: 1, rating: null, ratings: 0, attendance: null, notes: 0, recorded: 0, health: null, onTime: null });
});

test('teacherRows: notes written, recorded online classes, average class health, on time', () => {
  const rows = teacherRows(
    [
      cls({ note: {}, recording: { status: 'RECORDED' }, health: 80, onTime: true }),
      cls({ recording: { status: 'MISSING' }, health: 71, onTime: false }),
      cls({ location: {}, note: {} }), // in person: not counted for recording
    ],
    now,
  );
  assert.deepEqual(rows.get('t1'), { classes: 3, hours: 3, rating: null, ratings: 0, attendance: null, notes: 67, recorded: 50, health: 76, onTime: 50 });
});

test('studentRows: attendance % of marked classes, ratings given', () => {
  const rows = studentRows([
    cls({ attendance: [{ studentId: 's1', present: true }], feedback: [{ studentId: 's1', stars: 3 }] }),
    cls({ attendance: [{ studentId: 's1', present: false }] }),
  ]);
  assert.deepEqual(rows.get('s1'), { attended: 1, marked: 2, attendance: 50, rated: 1, rating: 3 });
});

test('toCsv: quotes fields', () => {
  assert.equal(toCsv([['a', 1, null], ['say "hi"', 'x,y', 2]]), '"a","1",""\r\n"say ""hi""","x,y","2"');
});
