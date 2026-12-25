const { test } = require('node:test');
const assert = require('node:assert/strict');
const { elapsed, format, week, toggleDaySelection, weekSummary, weekChartScale } = require('../src/domain/sleep');

test('elapsed survives simulated shutdown', () => {
  const start = Date.UTC(2026, 11, 21, 22);
  const restored = JSON.parse(JSON.stringify({
    start
  }));
  assert.equal(format(elapsed(restored.start, start + 8 * 3600000)), '08:00:00');
});

test('negative clock difference is clamped', () => assert.equal(elapsed(100, 50), 0));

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
    start: end - 7200000,
    end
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
    { start: tuesday - hour, end: tuesday }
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

test('weekly chart scale uses two-hour grid intervals and rounds up to fit all bars', () => {
  const hour = 3600000;
  assert.deepEqual(weekChartScale([]), {
    max: 12, ticks: [0, 2, 4, 6, 8, 10, 12]
  });
  assert.deepEqual(weekChartScale([{ ms: 8 * hour }, { ms: 13.5 * hour }]), {
    max: 14, ticks: [0, 2, 4, 6, 8, 10, 12, 14]
  });
  assert.equal(weekChartScale([{ ms: 24 * hour }]).max, 24);
});
