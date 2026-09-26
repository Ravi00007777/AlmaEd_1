import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSchedule, sheetCsvUrl } from '../src/lib/schedule-sheet';

test('a Google Sheet link becomes its CSV export, keeping the tab', () => {
  assert.equal(
    sheetCsvUrl('https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit#gid=42'),
    'https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/export?format=csv&gid=42');
  assert.equal(sheetCsvUrl('https://drive.google.com/file/d/abc/view'), null);
});

test('rows become classes in IST, with the usual ways people write dates and times', () => {
  const csv = [
    'Date,Time,Topic to cover',
    '29/09/2026,17:30,Quadratic equations',
    '2026-10-01,5:30 PM,"Factorisation, part 1"',
    '6.10.2026,5 pm,Revision + test',
    ',,',
    '07/10/2026,12:00 am,Midnight edge',
  ].join('\r\n');
  const { classes, errors } = parseSchedule(csv);
  assert.deepEqual(errors, []);
  assert.deepEqual(classes.map((c) => [c.scheduledAt.toISOString(), c.topic]), [
    ['2026-09-29T12:00:00.000Z', 'Quadratic equations'],
    ['2026-10-01T12:00:00.000Z', 'Factorisation, part 1'],
    ['2026-10-06T11:30:00.000Z', 'Revision + test'],
    ['2026-10-06T18:30:00.000Z', 'Midnight edge'],
  ]);
});

test('bad rows are reported with their sheet row number, good ones still come through', () => {
  const { classes, errors } = parseSchedule('Date,Time,Topic\n31/02/2026,17:30,x\ntomorrow,17:30,y\n01/10/2026,5,z\n01/10/2026,18:00,ok');
  assert.equal(classes.length, 1);
  assert.deepEqual(errors.map((e) => e.row), [2, 3, 4]);
  assert.match(errors[0]!.message, /not a real date/);
});

test('a sheet without Date/Time headers is refused clearly', () => {
  assert.match(parseSchedule('When,What\n1,2').errors[0]!.message, /"Date" and "Time"/);
});

test('the 4th column gives each class its own Meet link; empty means the batch link', () => {
  const { classes, errors } = parseSchedule(
    'Date,Time,Topic,Meet link\n29/09/2026,17:30,Algebra,https://meet.google.com/aaa-bbbb-ccc\n30/09/2026,17:30,Geometry,\n01/10/2026,17:30,Bad,meet.google.com/x');
  assert.deepEqual(classes.map((c) => c.meetLink), ['https://meet.google.com/aaa-bbbb-ccc', null]);
  assert.deepEqual(errors, [{ row: 4, message: '"meet.google.com/x" is not a https:// link' }]);
});
