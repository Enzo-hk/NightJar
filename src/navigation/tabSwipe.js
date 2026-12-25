const HORIZONTAL_RATIO = 1.5;
const CAPTURE_DISTANCE = 12;
const TAB_SWITCH_DISTANCE = 50;
const WEEK_SWITCH_DISTANCE = 50;

function isHorizontalSwipe(dx, dy, distance) {
  return Math.abs(dx) >= distance && Math.abs(dx) > Math.abs(dy) * HORIZONTAL_RATIO;
}

function shouldCaptureTabSwipe({ dx, dy, numberActiveTouches }) {
  return numberActiveTouches === 1 && isHorizontalSwipe(dx, dy, CAPTURE_DISTANCE);
}

function swipeDirection({ dx, dy }, distance) {
  if (!isHorizontalSwipe(dx, dy, distance)) return null;
  return dx < 0 ? 'left' : 'right';
}

function swipeTarget(gesture) {
  const direction = swipeDirection(gesture, TAB_SWITCH_DISTANCE);
  if (!direction) return null;
  return direction === 'left' ? 'Week' : 'Sleep';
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

function navigationAfterSwipe(state, origin, gesture) {
  if (state.tab === 'Week' && origin === 'chart') {
    const direction = swipeDirection(gesture, WEEK_SWITCH_DISTANCE);
    if (!direction) return state;
    return changeWeek(state, direction === 'right' ? -1 : 1);
  }

  const tab = swipeTarget(gesture);
  return tab && tab !== state.tab ? selectTab(state, tab) : state;
}

function tabPosition(tab) {
  return tab === 'Week' ? -1 : 0;
}

function dragPosition(state, origin, dx, width) {
  const displacement = width > 0 ? Math.max(-1, Math.min(1, dx / width)) : 0;
  if (origin === 'chart' && state.tab === 'Week') {
    return displacement < 0 && state.offset === 0 ? displacement * .15 : displacement;
  }
  const base = tabPosition(state.tab);
  const position = base + displacement;
  if (position > 0) return position * .15;
  if (position < -1) return -1 + (position + 1) * .15;
  return position;
}

function settlePosition(current, next, origin) {
  return origin === 'chart' ? current.offset - next.offset : tabPosition(next.tab);
}

module.exports = {
  shouldCaptureTabSwipe,
  swipeTarget,
  selectTab,
  changeWeek,
  navigationAfterSwipe,
  tabPosition,
  dragPosition,
  settlePosition
};
