const { test } = require('node:test');
const assert = require('node:assert/strict');
const { replaceDatePart, datePickerProps, sessionEditError, boundaryAdjustment } = require('../src/domain/sessionEdit');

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
  assert.equal(sessionEditError(start, end, [], undefined, end), null);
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
  const now = monday + 1000;
  assert.equal(sessionEditError(monday - 1000, monday, sessions, 2, now), null);
  assert.match(sessionEditError(monday - 1000, monday + 1, sessions, 2, now), /active session/i);
  assert.match(sessionEditError(monday + 1, monday + 2, sessions, 2, now), /active session/i);
});

test('a zero-duration recording occupies no time', () => {
  assert.equal(sessionEditError(10, 20, [{ id: 1, start: 15, end: 15 }], 2), null);
});

test('only real, whole-millisecond timestamps through now can be saved', () => {
  for (const bad of [1.5, '1', null, Infinity, -1e20]) {
    assert.match(sessionEditError(bad, 10), /valid dates/);
  }
  assert.equal(sessionEditError(0, 1, [], 1, 1), null);
  assert.match(sessionEditError(0, 2, [], 1, 1), /now/);
  assert.equal(replaceDatePart(10, undefined, 'date'), 10);
  assert.equal(replaceDatePart(10, new Date(NaN), 'time'), 10);
});

test('calendar bounds respect midnight, active timers and repair of future dates', () => {
  const midnight = +new Date(2026, 11, 25);
  const now = midnight + 3600000;
  const draft = { start: midnight - 86400000 * 2, end: midnight };
  assert.equal(+datePickerProps(draft, 'start', [], now).maximumDate, midnight - 1);
  const end = datePickerProps(draft, 'end', [{ start: midnight, end: null }], now);
  assert.equal(+end.minimumDate, draft.start + 1);
  assert.equal(+end.maximumDate, midnight);
  const future = datePickerProps({ start: now + 1, end: now + 2 }, 'end', [], now);
  assert.equal(future.minimumDate, undefined);
  assert.equal(+future.value, now);
  assert.equal(+future.maximumDate, now);
});

test('an optional trim matches the exact boundary without changing the draft', () => {
  const draft = { start: 60000, end: 180000 };
  const prev = { id: 1, start: 0, end: 105123 };
  const active = { id: 3, start: 170001, end: null };
  assert.deepEqual(boundaryAdjustment(draft, [prev], 2), { start: prev.end, end: draft.end });
  assert.deepEqual(boundaryAdjustment(draft, [active], 2), { start: draft.start, end: active.start });
  assert.equal(boundaryAdjustment(draft, [prev, active], 2), null);
  assert.equal(boundaryAdjustment(draft, [{ id: 4, start: 90000, end: 100000 }], 2), null);
  assert.deepEqual(draft, { start: 60000, end: 180000 });
});
