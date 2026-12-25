const { test } = require('node:test');
const assert = require('node:assert/strict');
const { replaceDatePart, sessionEditError } = require('../src/domain/sessionEdit');

test('date selection retains local hours, minutes, seconds and milliseconds', () => {
  const original = new Date(2026, 11, 25, 0, 29, 53, 564);
  const picked = new Date(2026, 11, 24, 13, 30);
  const actual = new Date(replaceDatePart(+original, picked, 'date'));
  assert.deepEqual(actual, new Date(2026, 11, 24, 0, 29, 53, 564));
});

test('time selection retains the calendar day and rounds the changed time to the minute', () => {
  const original = new Date(2026, 11, 25, 0, 29, 53, 564);
  const picked = new Date(2026, 11, 24, 23, 45, 59, 123);
  const actual = new Date(replaceDatePart(+original, picked, 'time'));
  assert.deepEqual(actual, new Date(2026, 11, 25, 23, 45));
});

test('confirming an unchanged time preserves the exact timestamp', () => {
  const original = new Date(2026, 11, 25, 0, 29, 53, 564);
  assert.equal(replaceDatePart(+original, new Date(2026, 11, 25, 0, 29), 'time'), +original);
});

test('validates overnight sessions and refuses reversed and invalid timestamps', () => {
  const start = +new Date(2026, 11, 24, 23);
  const end = +new Date(2026, 11, 25, 8);
  assert.equal(sessionEditError(start, end), null);
  assert.match(sessionEditError(end, start), /after start/);
  assert.match(sessionEditError(start, start), /after start/);
  assert.match(sessionEditError(NaN, end), /valid dates/);
});
