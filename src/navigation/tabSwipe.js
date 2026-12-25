const HORIZONTAL_RATIO = 1.5;
const CAPTURE_DISTANCE = 12;
const SWITCH_DISTANCE = 60;

function isHorizontalSwipe(dx, dy, distance) {
  return Math.abs(dx) >= distance && Math.abs(dx) > Math.abs(dy) * HORIZONTAL_RATIO;
}

function shouldCaptureTabSwipe({ dx, dy, numberActiveTouches }) {
  return numberActiveTouches === 1 && isHorizontalSwipe(dx, dy, CAPTURE_DISTANCE);
}

function swipeTarget({ dx, dy }) {
  if (!isHorizontalSwipe(dx, dy, SWITCH_DISTANCE)) return null;
  return dx < 0 ? 'Week' : 'Sleep';
}

module.exports = {
  shouldCaptureTabSwipe,
  swipeTarget
};
