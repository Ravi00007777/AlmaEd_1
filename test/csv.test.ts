import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv } from '../src/lib/csv';

test('parseCsv: quotes, escaped quotes, CRLF, blank lines', () => {
  assert.deepEqual(parseCsv('name,email\r\n"Rao, Asha",asha@x.com\n\n "Ravi ""R""" , r@x.com'), [
    ['name', 'email'],
    ['Rao, Asha', 'asha@x.com'],
    ['Ravi "R"', 'r@x.com'],
  ]);
});
