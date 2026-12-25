const { test } = require('node:test');
const assert = require('node:assert/strict');
const { elapsed, format, week } = require('../src/domain/sleep');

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
