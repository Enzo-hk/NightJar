const { test } = require('node:test');
const assert = require('node:assert/strict');
const { shouldCaptureTabSwipe, swipeTarget, selectTab, changeWeek, navigationAfterSwipe, tabPosition, dragPosition, settlePosition } = require('../src/navigation/tabSwipe');

test('only capture a deliberate single-finger horizontal drag', () => {
  assert.equal(shouldCaptureTabSwipe({ dx: -20, dy: 5, numberActiveTouches: 1 }), true);
  assert.equal(shouldCaptureTabSwipe({ dx: 20, dy: 5, numberActiveTouches: 1 }), true);
  assert.equal(shouldCaptureTabSwipe({ dx: 5, dy: 0, numberActiveTouches: 1 }), false);
  assert.equal(shouldCaptureTabSwipe({ dx: 20, dy: 40, numberActiveTouches: 1 }), false);
  assert.equal(shouldCaptureTabSwipe({ dx: 20, dy: 20, numberActiveTouches: 1 }), false);
  assert.equal(shouldCaptureTabSwipe({ dx: 20, dy: 0, numberActiveTouches: 2 }), false);
});

test('swiping left selects Week and swiping right selects Sleep without wrapping', () => {
  assert.equal(swipeTarget({ dx: -50, dy: 5 }), 'Week');
  assert.equal(swipeTarget({ dx: 50, dy: 5 }), 'Sleep');
});

test('short, vertical and diagonal swipes do not switch tabs', () => {
  assert.equal(swipeTarget({ dx: -49, dy: 0 }), null);
  assert.equal(swipeTarget({ dx: 49, dy: 0 }), null);
  assert.equal(swipeTarget({ dx: 70, dy: 100 }), null);
  assert.equal(swipeTarget({ dx: -70, dy: 70 }), null);
});

test('chart swipes change weeks rather than switching tabs', () => {
  const current = { tab: 'Week', offset: 0, selectedDay: 123 };
  const older = navigationAfterSwipe(current, 'chart', { dx: 50, dy: 5 });
  assert.deepEqual(older, { tab: 'Week', offset: -1, selectedDay: null });

  const evenOlder = navigationAfterSwipe(older, 'chart', { dx: 80, dy: 0 });
  assert.equal(evenOlder.offset, -2);
  assert.deepEqual(navigationAfterSwipe(evenOlder, 'chart', { dx: -50, dy: 5 }), older);
});

test('swiping or navigating forward from the current week is a no-op', () => {
  const current = { tab: 'Week', offset: 0, selectedDay: 123 };
  assert.equal(navigationAfterSwipe(current, 'chart', { dx: -80, dy: 0 }), current);
  assert.equal(changeWeek(current, 1), current);
});

test('tab swipes outside the chart still work and do not wrap', () => {
  const week = { tab: 'Week', offset: -2, selectedDay: 123 };
  const sleep = { tab: 'Sleep', offset: 0, selectedDay: null };
  assert.deepEqual(navigationAfterSwipe(week, 'tab', { dx: 50, dy: 0 }), sleep);
  assert.equal(navigationAfterSwipe(week, 'tab', { dx: -80, dy: 0 }), week);
  assert.deepEqual(navigationAfterSwipe(sleep, 'tab', { dx: -50, dy: 0 }), {
    tab: 'Week', offset: 0, selectedDay: null
  });
});

test('short, vertical and diagonal chart drags leave the week and selection unchanged', () => {
  const week = { tab: 'Week', offset: -1, selectedDay: 123 };
  for (const gesture of [{ dx: 49, dy: 0 }, { dx: -49, dy: 0 }, { dx: 10, dy: 100 }, { dx: 80, dy: 70 }]) {
    assert.equal(navigationAfterSwipe(week, 'chart', gesture), week);
  }
});

test('week arrow navigation clears selection, tapping the active tab keeps its week', () => {
  const week = { tab: 'Week', offset: -2, selectedDay: 123 };
  assert.deepEqual(changeWeek(week, 1), { tab: 'Week', offset: -1, selectedDay: null });
  assert.deepEqual(selectTab(week, 'Week'), { tab: 'Week', offset: -2, selectedDay: null });
  assert.deepEqual(selectTab(week, 'Sleep'), { tab: 'Sleep', offset: 0, selectedDay: null });
});

test('tab drag follows the finger and resists the outer edges', () => {
  const sleep = { tab: 'Sleep', offset: 0, selectedDay: null };
  const week = { tab: 'Week', offset: 0, selectedDay: null };
  assert.equal(tabPosition('Sleep'), 0);
  assert.equal(tabPosition('Week'), -1);
  assert.equal(dragPosition(sleep, 'tab', -100, 400), -.25);
  assert.equal(dragPosition(week, 'tab', 100, 400), -.75);
  assert.equal(dragPosition(sleep, 'tab', 400, 400), .15);
  assert.equal(dragPosition(week, 'tab', -400, 400), -1.15);
  assert.equal(settlePosition(sleep, week, 'tab'), -1);
});

test('chart drag previews adjacent weeks and resists future weeks', () => {
  const current = { tab: 'Week', offset: 0, selectedDay: null };
  const older = { ...current, offset: -1 };
  assert.equal(dragPosition(current, 'chart', 100, 400), .25);
  assert.equal(dragPosition(current, 'chart', -400, 400), -.15);
  assert.equal(dragPosition(older, 'chart', -100, 400), -.25);
  assert.equal(settlePosition(current, older, 'chart'), 1);
  assert.equal(settlePosition(older, current, 'chart'), -1);
  assert.equal(settlePosition(current, current, 'chart'), 0);
});
