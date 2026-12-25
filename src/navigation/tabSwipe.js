const HORIZONTAL_RATIO = 1.5;
const CAPTURE_DISTANCE = 12;
const SWITCH_DISTANCE = 60;

function isHorizontalSwipe(dx, dy, distance) {
  return Math.abs(dx) >= distance && Math.abs(dx) > Math.abs(dy) * HORIZONTAL_RATIO;
}

function shouldCaptureTabSwipe({ dx, dy, numberActiveTouches }) {
  return numberActiveTouches === 1 && isHorizontalSwipe(dx, dy, CAPTURE_DISTANCE);
}

function swipeDirection({ dx, dy }) {
  if (!isHorizontalSwipe(dx, dy, SWITCH_DISTANCE)) return null;
  return dx < 0 ? 'left' : 'right';
}

function swipeTarget(gesture) {
  const direction = swipeDirection(gesture);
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
    const direction = swipeDirection(gesture);
    if (!direction) return state;
    return changeWeek(state, direction === 'right' ? -1 : 1);
  }

  const tab = swipeTarget(gesture);
  return tab && tab !== state.tab ? selectTab(state, tab) : state;
}

module.exports = {
  shouldCaptureTabSwipe,
  swipeTarget,
  selectTab,
  changeWeek,
  navigationAfterSwipe
};
