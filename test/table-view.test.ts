import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE_SIZE, tableView, withParams } from '../src/lib/table-view';

const rows = Array.from({ length: 30 }, (_, i) => ({ name: `Student ${String(i + 1).padStart(2, '0')}`, batches: i % 3 }));
const opts = { search: (r: (typeof rows)[0]) => r.name, sorts: { name: (r: (typeof rows)[0]) => r.name, batches: (r: (typeof rows)[0]) => r.batches }, sort: 'name' };

test('tableView: search, sort either way, 25 a page', () => {
  const v = tableView(rows, {}, opts);
  assert.equal(v.rows.length, PAGE_SIZE);
  assert.deepEqual([v.total, v.page, v.pages, v.sort, v.dir], [30, 1, 2, 'name', 'asc']);
  assert.equal(tableView(rows, { page: '2' }, opts).rows[0].name, 'Student 26');
  assert.equal(tableView(rows, { page: '9' }, opts).page, 2); // past the end: the last page
  assert.equal(tableView(rows, { sort: 'name', dir: 'desc' }, opts).rows[0].name, 'Student 30');
  assert.equal(tableView(rows, { sort: 'batches', dir: 'desc' }, opts).rows[0].batches, 2);
  assert.equal(tableView(rows, { sort: 'nope' }, opts).sort, 'name');
  assert.deepEqual(tableView(rows, { q: 'student 1' }, opts).rows.map((r) => r.name), Array.from({ length: 10 }, (_, i) => `Student 1${i}`));
});

test('withParams: changes some, drops empty ones', () => {
  assert.equal(withParams('/admin/students', { q: 'ra', page: '2' }, { page: undefined, sort: 'name' }), '/admin/students?q=ra&sort=name');
  assert.equal(withParams('/admin/students', {}, {}), '/admin/students');
});
