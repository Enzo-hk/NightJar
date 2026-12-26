const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  elapsed, format, duration, sessionWeekday, week, toggleDaySelection, weekSummary,
  weekChartScale, timerState, nextHistoryChange, dailyTotals, weekFromTotals
} = require('../src/domain/sleep');

test('timer cannot start inside or before a misdated session, but can touch its end', () => {
  const rows = [{ start: 20, end: 30 }];
  assert.equal(timerState(rows, 10).action, 'review');
  assert.equal(timerState(rows, 25).action, 'review');
  assert.equal(timerState(rows, 30).action, 'start');
});

test('timer rejects clock rollback, zero duration and overlaps while allowing short recordings', () => {
  const active = { start: 10, end: null };
  assert.equal(timerState([active], 9).action, 'wait');
  assert.equal(timerState([active], 10).action, 'wait');
  assert.equal(timerState([active], 11).action, 'stop');
  const rows = [active, { start: 20, end: 30 }];
  assert.equal(timerState(rows, 20).action, 'stop');
  assert.equal(timerState(rows, 21).action, 'review');
});

test('elapsed survives simulated shutdown', () => {
  const start = Date.UTC(2026, 11, 21, 22);
  const restored = JSON.parse(JSON.stringify({
    start
  }));
  assert.equal(format(elapsed(restored.start, start + 8 * 3600000)), '08:00:00');
});

test('negative clock difference is clamped', () => assert.equal(elapsed(100, 50), 0));

test('zero-length history cannot lower the recorded-day average', () => {
  const monday = +new Date(2026, 11, 21, 8);
  const tuesday = monday + 86400000;
  const days = week([{ start: monday - 1000, end: monday }, { start: tuesday, end: tuesday }], new Date(tuesday));
  assert.equal(weekSummary(days, null).ms, 1000);
  assert.equal(days[1].count, 0);
});

test('long sessions retain the full scale without unbounded grid lines', () => {
  const { max, ticks } = weekChartScale([{ ms: 365 * 86400000 }]);
  assert.equal(max, 365 * 24);
  assert.equal(ticks.at(-1), max);
  assert.ok(ticks.length <= 6);
});

test('session titles use the full weekday for naps and the longer side of midnight', () => {
  const friday = +new Date(2026, 11, 25);
  const hour = 3600000;
  assert.equal(sessionWeekday({ start: friday + hour, end: friday + 2 * hour }), 'Friday');
  assert.equal(sessionWeekday({ start: friday - 4 * hour, end: friday + hour }), 'Thursday');
  assert.equal(sessionWeekday({ start: friday - hour, end: friday + 7 * hour }), 'Friday');
  assert.equal(sessionWeekday({ start: friday - hour, end: friday }), 'Thursday');
});

test('an exact split favors the wake-up day without rounding away a one-millisecond difference', () => {
  const midnight = +new Date(2027, 0, 1);
  const start = midnight - 3600000;
  assert.equal(sessionWeekday({ start, end: midnight + 3600000 }), 'Friday');
  assert.equal(sessionWeekday({ start, end: midnight + 3599999 }), 'Thursday');
});

test('week groups overnight sleep by wake date and excludes active', () => {
  const end = new Date(2026, 11, 22, 7).getTime();
  const days = week([{
    start: end - 8 * 3600000,
    end
  }, {
    start: end,
    end: null
  }], new Date(end));
  assert.equal(days[1].ms, 8 * 3600000);
  assert.equal(days[0].count, 0);
  assert.equal(days.length, 7);
});

test('multiple sessions sum and previous week works', () => {
  const end = new Date(2026, 11, 15, 7).getTime();
  const days = week([{
    start: end - 3600000,
    end
  }, {
    start: end - 10800000,
    end: end - 3600000
  }], new Date(2026, 11, 22), -1);
  assert.equal(days[1].ms, 10800000);
});

test('select a recorded day to show its combined sleep duration instead of the average', () => {
  const monday = new Date(2026, 11, 21, 8).getTime();
  const tuesday = new Date(2026, 11, 22, 8).getTime();
  const hour = 3600000;
  const days = week([
    { start: monday - 6 * hour, end: monday },
    { start: tuesday - 8 * hour, end: tuesday },
    { start: tuesday + 4 * hour, end: tuesday + 5 * hour }
  ], new Date(tuesday));

  const average = weekSummary(days, null);
  assert.equal(average.total, 15 * hour);
  assert.equal(average.ms, 7.5 * hour);
  assert.equal(average.selected, null);

  const first = toggleDaySelection(null, +days[0].date);
  assert.equal(weekSummary(days, first).ms, 6 * hour);
  const second = toggleDaySelection(first, +days[1].date);
  assert.equal(weekSummary(days, second).ms, 9 * hour);
  assert.equal(weekSummary(days, second).total, average.total);
  const deselected = toggleDaySelection(second, +days[1].date);
  assert.equal(deselected, null);
  assert.equal(weekSummary(days, deselected).ms, average.ms);
});

test('overlapping history counts each instant once without changing the saved rows', () => {
  const hour = 3600000;
  const start = +new Date(2026, 11, 21);
  const sessions = [
    { start: start + 7 * hour, end: start + 9 * hour },
    { start, end: start + 8 * hour },
    { start: start + hour, end: start + 2 * hour },
    { start, end: start + 8 * hour }
  ];
  const original = structuredClone(sessions);
  const days = week(sessions, new Date(start));
  assert.equal(days[0].count, 4);
  assert.equal(days[0].ms, 9 * hour);
  assert.equal(weekSummary(days, null).total, 9 * hour);
  assert.equal(weekSummary(days, +days[0].date).ms, 9 * hour);
  assert.deepEqual(sessions, original);
});

test('overlap across weeks credits only new time to the later wake date', () => {
  const hour = 3600000;
  const monday = new Date(2026, 11, 21);
  const sessions = [
    { start: +monday - 2 * hour, end: +monday + 7 * hour },
    { start: +monday - 3 * hour, end: +monday - hour }
  ];
  assert.equal(week(sessions, monday, -1)[6].ms, 2 * hour);
  assert.equal(week(sessions, monday)[0].ms, 8 * hour);
});

test('missing recordings show no duration and selections outside the week fall back to the average', () => {
  const monday = new Date(2026, 11, 21, 8).getTime();
  const hour = 3600000;
  const days = week([{ start: monday - hour, end: monday }], new Date(monday));
  const empty = weekSummary(days, +days[1].date);
  assert.equal(empty.selected, days[1]);
  assert.equal(empty.ms, null);
  assert.equal(weekSummary(days, +new Date(2026, 11, 14)).ms, hour);
  assert.equal(weekSummary(week([], new Date(monday)), null).ms, null);
});

test('weekly chart fits the tallest bar with evenly spaced whole-hour lines', () => {
  const hour = 3600000;
  assert.deepEqual(weekChartScale([{ ms: 8 * hour + 40 * 60000 }, { ms: 2 * hour }]), {
    max: 10, ticks: [0, 2, 4, 6, 8, 10]
  });
  assert.deepEqual(weekChartScale([{ ms: 8 * hour }, { ms: 13.5 * hour }]), {
    max: 14, ticks: [0, 7, 14]
  });
  assert.deepEqual(weekChartScale([{ ms: 8 * hour }]), {
    max: 8, ticks: [0, 2, 4, 6, 8]
  });
  assert.equal(weekChartScale([{ ms: 8 * hour + 1 }]).max, 10);
});

test('empty weeks keep a default scale and short naps use a smaller scale', () => {
  const empty = { max: 12, ticks: [0, 3, 6, 9, 12] };
  assert.deepEqual(weekChartScale([]), empty);
  assert.deepEqual(weekChartScale(week([])), empty);
  assert.deepEqual(weekChartScale([{ ms: 30 * 60000 }]), {
    max: 2, ticks: [0, 1, 2]
  });
});

test('one history snapshot serves adjacent weeks and excludes active and future rows', () => {
  const monday = +new Date(2026, 11, 21);
  const hour = 3600000;
  const rows = [
    { start: monday - 3 * hour, end: monday - hour },
    { start: monday - 2 * hour, end: monday + hour },
    { start: monday - 4 * hour, end: monday + 2 * hour },
    { start: monday + hour, end: null }
  ];
  const totals = dailyTotals(rows, monday + hour);
  for (const offset of [-1, 0, 1]) {
    assert.deepEqual(weekFromTotals(totals, monday, offset), week(rows.slice(0, 2), monday, offset));
  }
  assert.equal(duration(27 * hour + 119999), '27h 1m');
});

test('history wakes at the next local midnight, future wake time or active timer boundary', () => {
  const now = +new Date(2026, 2, 29);
  assert.equal(nextHistoryChange([], now), +new Date(2026, 2, 30));
  assert.equal(nextHistoryChange([{ start: now - 1, end: now + 50 }], now), now + 50);
  assert.equal(nextHistoryChange([{ start: now, end: null }], now), now + 1);
  assert.equal(nextHistoryChange([{ start: now + 10, end: now + 20 }], now), now + 11);
});

test('week history keeps misdated rows reachable and preserves ordering', () => {
  const { sessionsForWeek } = require('../src/domain/sleep');
  const monday = +new Date(2026, 11, 21);
  const previousMonday = +new Date(2026, 11, 14);
  const nextMonday = +new Date(2026, 11, 28);
  const rows = [
    { id: 1, start: nextMonday, end: nextMonday + 1 },
    { id: 2, start: monday, end: null },
    { id: 3, start: monday - 1, end: monday },
    { id: 4, start: previousMonday, end: monday - 1 },
    { id: 5, start: previousMonday - 1, end: previousMonday },
    { id: 6, start: previousMonday - 2, end: previousMonday - 1 }
  ];
  const current = week(rows, new Date(monday));
  const previous = week(rows, new Date(monday), -1);
  assert.deepEqual(sessionsForWeek(rows, current, 0).map(r => r.id), [1, 3]);
  assert.deepEqual(sessionsForWeek(rows, previous, -1).map(r => r.id), [4, 5]);
  assert.deepEqual(rows.map(r => r.id), [1, 2, 3, 4, 5, 6]);
});
