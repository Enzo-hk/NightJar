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

test('rejects partial, contained, enclosing and identical overlaps with another session', () => {
  const sessions = [{ id: 1, start: 10, end: 20 }];
  for (const [start, end] of [[5, 11], [19, 25], [12, 18], [5, 25], [10, 20]]) {
    assert.match(sessionEditError(start, end, sessions, 2), /overlaps another session/i);
  }
});

test('ignores the edited row and permits touching endpoints on either side', () => {
  const sessions = [
    { id: 1, start: 10, end: 20 },
    { id: 2, start: 21, end: 29 },
    { id: 3, start: 30, end: 40 }
  ];
  assert.equal(sessionEditError(21, 29, sessions, 2), null);
  assert.equal(sessionEditError(20, 30, sessions, 2), null);
});

test('an active session blocks edits beyond its start, including across weeks', () => {
  const monday = +new Date(2026, 11, 21);
  const sessions = [{ id: 1, start: monday, end: null }];
  assert.equal(sessionEditError(monday - 1000, monday, sessions, 2), null);
  assert.match(sessionEditError(monday - 1000, monday + 1, sessions, 2), /active session/i);
  assert.match(sessionEditError(monday + 1, monday + 2, sessions, 2), /active session/i);
});

test('a zero-duration recording occupies no time', () => {
  assert.equal(sessionEditError(10, 20, [{ id: 1, start: 15, end: 15 }], 2), null);
});
