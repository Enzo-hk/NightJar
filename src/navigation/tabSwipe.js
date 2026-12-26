const HORIZONTAL_RATIO = 1.5;
const CAPTURE_DISTANCE = 8;
const MIN_FLING_DISTANCE = 12;
// PanResponder reports velocity in layout points per millisecond.
const FLING_VELOCITY = .5;
const FLING_IDLE_MS = 100;
const EDGE_RESISTANCE = .15;

function isHorizontalSwipe(dx, dy, distance) {
  return Math.abs(dx) >= distance && Math.abs(dx) > Math.abs(dy) * HORIZONTAL_RATIO;
}

function shouldCaptureTabSwipe({ dx, dy, numberActiveTouches }) {
  return numberActiveTouches === 1 && isHorizontalSwipe(dx, dy, CAPTURE_DISTANCE);
}

function startsVertically({ dx, dy }) {
  return Math.abs(dy) >= CAPTURE_DISTANCE && Math.abs(dy) >= Math.abs(dx);
}

function pageVisibility(visible) {
  return {
    pointerEvents: visible ? 'auto' : 'none',
    importantForAccessibility: visible ? 'auto' : 'no-hide-descendants',
    accessibilityElementsHidden: !visible
  };
}

function selectTab(state, tab) {
  if (state.tab !== tab) return { tab, offset: 0, selectedDay: null };
  return state.selectedDay === null ? state : { ...state, selectedDay: null };
}

function changeWeek(state, delta) {
  const offset = Math.min(0, state.offset + delta);
  if (offset === state.offset) return state;
  return { ...state, offset, selectedDay: null };
}

function tabPosition(tab) {
  return tab === 'Week' ? -1 : 0;
}

function restPosition(state, origin) {
  return origin === 'chart' ? 0 : tabPosition(state.tab);
}

function bounds(state, origin) {
  return origin === 'chart'
    ? [state.offset === 0 ? 0 : -1, 1]
    : [-1, 0];
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function dragPosition(state, origin, dx, width, start = restPosition(state, origin)) {
  if (!(width > 0) || !Number.isFinite(dx)) return start;
  const [min, max] = bounds(state, origin);
  // Undo the edge resistance when picking up an interrupted animation,
  // so zero additional travel leaves the track exactly where it was.
  const base = start < min ? min + (start - min) / EDGE_RESISTANCE
    : start > max ? max + (start - max) / EDGE_RESISTANCE : start;
  const position = origin === 'chart'
    ? clamp(base + dx / width, -1, 1)
    : clamp(base + dx / width, min - 1, max + 1);
  if (position < min) return min + (position - min) * EDGE_RESISTANCE;
  if (position > max) return max + (position - max) * EDGE_RESISTANCE;
  return position;
}

function previewTab(position) {
  return position <= -.5 ? 'Week' : 'Sleep';
}

function previewWeekDelta(position) {
  if (position >= .5) return -1;
  if (position <= -.5) return 1;
  return 0;
}

function releaseVelocity(velocity, releasedAt, lastMovedAt) {
  return Number.isFinite(velocity) && releasedAt - lastMovedAt <= FLING_IDLE_MS &&
    releasedAt >= lastMovedAt ? velocity : 0;
}

function isFling({ dx, dy, vx = 0, vy = 0 }) {
  return isHorizontalSwipe(dx, dy, MIN_FLING_DISTANCE) &&
    Number.isFinite(vx) && Math.abs(vx) >= FLING_VELOCITY &&
    Math.abs(vx) > Math.abs(vy) * HORIZONTAL_RATIO &&
    Math.sign(vx) === Math.sign(dx);
}

function navigationAfterSwipe(state, origin, gesture, width, start = restPosition(state, origin)) {
  if (!(width > 0)) return state;
  const position = dragPosition(state, origin, gesture.dx, width, start);
  const [min, max] = bounds(state, origin);
  // Snap in the fling direction from the actual visual position (not simply
  // the previous committed page). This also makes interrupted swipes reversible.
  const snap = isFling(gesture)
    ? clamp(gesture.vx > 0 ? Math.ceil(position) : Math.floor(position), min, max)
    : origin === 'chart' ? -previewWeekDelta(position) : tabPosition(previewTab(position));

  if (origin === 'chart') return changeWeek(state, -snap);
  const tab = previewTab(snap);
  return tab === state.tab ? state : selectTab(state, tab);
}

function settlePosition(current, next, origin) {
  return origin === 'chart' ? current.offset - next.offset : tabPosition(next.tab);
}

function springVelocity(velocity, width, position, target) {
  if (!(width > 0) || !Number.isFinite(velocity)) return 0;
  // Animated.spring uses units per second; the animated track is in pages.
  const normalized = clamp(velocity * 1000 / width, -8, 8);
  return Math.sign(normalized) === Math.sign(target - position) ? normalized : 0;
}

module.exports = {
  pageVisibility,
  shouldCaptureTabSwipe,
  startsVertically,
  selectTab,
  changeWeek,
  navigationAfterSwipe,
  tabPosition,
  restPosition,
  dragPosition,
  previewTab,
  previewWeekDelta,
  releaseVelocity,
  settlePosition,
  springVelocity
};
