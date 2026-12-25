const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  shouldCaptureTabSwipe, startsVertically, selectTab, changeWeek,
  navigationAfterSwipe, tabPosition, dragPosition, settlePosition,
  previewTab, previewWeekDelta, releaseVelocity, springVelocity
} = require('../src/navigation/tabSwipe');

const sleep = { tab: 'Sleep', offset: 0, selectedDay: null };
const week = { tab: 'Week', offset: 0, selectedDay: null };
const older = { tab: 'Week', offset: -1, selectedDay: 123 };
const width = 400;
const gesture = (dx, vx = 0, dy = 0, vy = 0) => ({ dx, dy, vx, vy });

test('only capture a deliberate single-finger horizontal drag', () => {
  for (const dx of [-8, 8, -20, 20]) {
    assert.equal(shouldCaptureTabSwipe({ dx, dy: 2, numberActiveTouches: 1 }), true);
  }
  for (const g of [
    { dx: 5, dy: 0, numberActiveTouches: 1 },
    { dx: 20, dy: 40, numberActiveTouches: 1 },
    { dx: 20, dy: 20, numberActiveTouches: 1 },
    { dx: 20, dy: 0, numberActiveTouches: 2 }
  ]) assert.equal(shouldCaptureTabSwipe(g), false);
  assert.equal(startsVertically({ dx: 1, dy: 8 }), true);
  assert.equal(startsVertically({ dx: 30, dy: 8 }), false);
  assert.equal(startsVertically({ dx: 0, dy: 5 }), false);
});

test('a short fast flick switches tabs, but the same slow drag does not', () => {
  assert.deepEqual(navigationAfterSwipe(sleep, 'tab', gesture(-20, -.8), width), week);
  assert.deepEqual(navigationAfterSwipe(week, 'tab', gesture(20, .8), width), sleep);
  assert.equal(navigationAfterSwipe(sleep, 'tab', gesture(-20, -.2), width), sleep);
  assert.equal(navigationAfterSwipe(week, 'tab', gesture(20, .2), width), week);
});

test('slow drags snap at half the measured viewport, not a fixed point distance', () => {
  for (const w of [300, 400, 700]) {
    assert.equal(navigationAfterSwipe(sleep, 'tab', gesture(-w * .49), w), sleep);
    assert.deepEqual(navigationAfterSwipe(sleep, 'tab', gesture(-w * .5), w), week);
    assert.equal(navigationAfterSwipe(week, 'tab', gesture(w * .49), w), week);
    assert.deepEqual(navigationAfterSwipe(week, 'tab', gesture(w * .51), w), sleep);
  }
});

test('tiny motions, diagonal flicks, mismatched and nonfinite velocity do not fling', () => {
  for (const g of [
    gesture(-7, -2), gesture(-20, -.8, 20, -.8),
    gesture(-20, .9), gesture(-20, -Infinity),
    gesture(-20, -.8, 0, .9)
  ]) assert.equal(navigationAfterSwipe(sleep, 'tab', g, width), sleep);
  assert.equal(navigationAfterSwipe(sleep, 'tab', gesture(-40, -1), 0), sleep);
});

test('a pause before releasing suppresses stale fling velocity', () => {
  assert.equal(releaseVelocity(.8, 100, 40), .8);
  assert.equal(releaseVelocity(-.8, 141, 40), 0);
  assert.equal(releaseVelocity(Infinity, 100, 40), 0);
  assert.equal(releaseVelocity(.8, 10, 40), 0);
});

test('chart uses the same fast fling and half-width rules, without switching tabs', () => {
  const prior = { tab: 'Week', offset: -1, selectedDay: null };
  assert.deepEqual(navigationAfterSwipe(week, 'chart', gesture(20, .8), width), prior);
  assert.equal(navigationAfterSwipe(week, 'chart', gesture(20, .2), width), week);
  assert.equal(navigationAfterSwipe(older, 'chart', gesture(-199), width), older);
  assert.deepEqual(navigationAfterSwipe(older, 'chart', gesture(-200), width), week);
  assert.deepEqual(navigationAfterSwipe(older, 'chart', gesture(201), width),
    { tab: 'Week', offset: -2, selectedDay: null });
});

test('do not wrap tabs or navigate into future weeks', () => {
  assert.equal(navigationAfterSwipe(sleep, 'tab', gesture(300, .8), width), sleep);
  assert.equal(navigationAfterSwipe(week, 'tab', gesture(-300, -.8), width), week);
  assert.equal(navigationAfterSwipe(week, 'chart', gesture(-300, -.8), width), week);
  assert.equal(changeWeek(week, 1), week);
});

test('tab navigation outside the chart resets week and selection; cancelled swipes preserve them', () => {
  assert.deepEqual(navigationAfterSwipe(older, 'tab', gesture(20, .8), width), sleep);
  assert.equal(navigationAfterSwipe(older, 'tab', gesture(20), width), older);
  assert.deepEqual(changeWeek(older, 1), week);
  assert.deepEqual(selectTab(older, 'Week'), { ...older, selectedDay: null });
  assert.deepEqual(selectTab(older, 'Sleep'), sleep);
});

test('tab drag follows the finger and resists the outer edges', () => {
  assert.equal(tabPosition('Sleep'), 0);
  assert.equal(tabPosition('Week'), -1);
  assert.equal(dragPosition(sleep, 'tab', -100, width), -.25);
  assert.equal(dragPosition(week, 'tab', 100, width), -.75);
  assert.equal(dragPosition(sleep, 'tab', 400, width), .15);
  assert.equal(dragPosition(week, 'tab', -400, width), -1.15);
  assert.equal(settlePosition(sleep, week, 'tab'), -1);
});

test('chart drag previews adjacent weeks and resists future weeks', () => {
  assert.equal(dragPosition(week, 'chart', 100, width), .25);
  assert.equal(dragPosition(week, 'chart', -400, width), -.15);
  assert.equal(dragPosition(older, 'chart', -100, width), -.25);
  assert.equal(dragPosition(older, 'chart', -500, width), -1);
  assert.equal(dragPosition(week, 'chart', 500, width), 1);
  assert.equal(settlePosition(week, older, 'chart'), 1);
  assert.equal(settlePosition(older, week, 'chart'), -1);
  assert.equal(settlePosition(week, week, 'chart'), 0);
});

test('live indicators change at the midpoint and revert as the finger moves back', () => {
  assert.deepEqual([-.49, -.5, -.8, -.49, 0].map(previewTab),
    ['Sleep', 'Week', 'Week', 'Sleep', 'Sleep']);
  assert.deepEqual([0, .49, .5, .8, .49, -.49, -.5].map(previewWeekDelta),
    [0, 0, -1, -1, 0, 0, 1]);
});

test('interruption starts from the actual presentation position, including resisted edges', () => {
  assert.equal(dragPosition(sleep, 'tab', 0, width, -.7), -.7);
  assert.equal(dragPosition(week, 'chart', 0, width, -.1), -.1);
  assert.ok(Math.abs(dragPosition(sleep, 'tab', 100, width, -.7) - -.45) < 1e-10);
  assert.deepEqual(navigationAfterSwipe(sleep, 'tab', gesture(20, .8), width, -.8), sleep);
  assert.deepEqual(navigationAfterSwipe(older, 'chart', gesture(-20, -.8), width, .8), older);
  assert.deepEqual(navigationAfterSwipe(older, 'chart', gesture(20, .8), width, -.8), older);
});

test('spring momentum is normalized to pages per second and safely bounded', () => {
  assert.equal(springVelocity(-.8, width, -.2, -1), -2);
  assert.equal(springVelocity(.8, width, -.2, -1), 0);
  assert.equal(springVelocity(50, width, .1, 1), 8);
  assert.equal(springVelocity(-Infinity, width, -.2, -1), 0);
});
