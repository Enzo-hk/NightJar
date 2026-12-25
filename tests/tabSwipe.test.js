const { test } = require('node:test');
const assert = require('node:assert/strict');
const { shouldCaptureTabSwipe, swipeTarget } = require('../src/navigation/tabSwipe');

test('only capture a deliberate single-finger horizontal drag', () => {
  assert.equal(shouldCaptureTabSwipe({ dx: -20, dy: 5, numberActiveTouches: 1 }), true);
  assert.equal(shouldCaptureTabSwipe({ dx: 20, dy: 5, numberActiveTouches: 1 }), true);
  assert.equal(shouldCaptureTabSwipe({ dx: 5, dy: 0, numberActiveTouches: 1 }), false);
  assert.equal(shouldCaptureTabSwipe({ dx: 20, dy: 40, numberActiveTouches: 1 }), false);
  assert.equal(shouldCaptureTabSwipe({ dx: 20, dy: 20, numberActiveTouches: 1 }), false);
  assert.equal(shouldCaptureTabSwipe({ dx: 20, dy: 0, numberActiveTouches: 2 }), false);
});

test('swiping left selects Week and swiping right selects Sleep without wrapping', () => {
  assert.equal(swipeTarget({ dx: -60, dy: 5 }), 'Week');
  assert.equal(swipeTarget({ dx: 60, dy: 5 }), 'Sleep');
});

test('short, vertical and diagonal swipes do not switch tabs', () => {
  assert.equal(swipeTarget({ dx: -59, dy: 0 }), null);
  assert.equal(swipeTarget({ dx: 70, dy: 100 }), null);
  assert.equal(swipeTarget({ dx: -70, dy: 70 }), null);
});
