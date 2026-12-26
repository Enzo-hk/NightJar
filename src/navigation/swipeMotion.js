const {
  changeWeek, selectTab, restPosition, tabPosition, dragPosition, previewTab,
  navigationAfterSwipe, settlePosition, releaseVelocity, springVelocity
} = require('./tabSwipe');

// Gestures are relative to the committed week. The native animation stays in
// absolute page coordinates so React can swap neighbors without moving the chart.
function trackBase(state, origin) {
  return origin === 'chart' ? -state.offset : 0;
}

function createSwipeMotion({ values, spring, getNavigation, commitNavigation, onTabPreview, reduceMotion }) {
  const motions = { tab: null, chart: null };
  const owns = motion => motions[motion.origin] === motion;
  const isBusy = origin => origin ? !!motions[origin] : !!(motions.tab || motions.chart);
  const canStart = origin => !motions[origin] || motions[origin].phase === 'spring';

  function stop(origin) {
    motions[origin] = null; // Invalidate before stopAnimation invokes its old callback.
    values[origin].stopAnimation();
  }

  function reset(origin, position) {
    stop(origin);
    values[origin].setValue(position);
    if (origin === 'tab') onTabPreview(previewTab(position));
  }

  function syncNavigation(previous, next) {
    if (previous.tab !== next.tab) {
      reset('tab', tabPosition(next.tab));
      reset('chart', 0);
    } else if (previous.offset !== next.offset) {
      motions.chart = null;
    }
  }

  function settle(origin, target, velocity = 0) {
    const motion = { origin, phase: 'spring' };
    motions[origin] = motion;
    const value = values[origin];
    const base = trackBase(getNavigation(), origin);
    if (origin === 'tab') onTabPreview(previewTab(target));

    function finish({ finished }) {
      if (!owns(motion)) return;
      if (!finished) {
        reset(origin, base + restPosition(getNavigation(), origin));
        return;
      }
      const current = getNavigation();
      const next = origin === 'chart'
        ? changeWeek(current, -target)
        : target === tabPosition(current.tab) ? current
          : selectTab(current, target === -1 ? 'Week' : 'Sleep');
      if (next === current) {
        motions[origin] = null;
      } else {
        // Lock only until React commits the new interactive page.
        motion.phase = 'commit';
        if (origin === 'tab') stop('chart');
        commitNavigation(next);
      }
    }

    if (reduceMotion()) {
      value.setValue(base + target);
      finish({ finished: true });
    } else {
      spring(value, {
        toValue: base + target,
        velocity,
        stiffness: 280,
        damping: 30,
        mass: 1,
        overshootClamping: true,
        useNativeDriver: true
      }).start(finish);
    }
  }

  function navigateTab(tab) {
    if (!canStart('tab')) return;
    const current = getNavigation();
    if (tab === current.tab && !isBusy('tab')) {
      const next = selectTab(current, tab);
      if (next !== current) commitNavigation(next);
      return;
    }
    settle('tab', tabPosition(tab));
  }

  function navigateWeek(delta) {
    if (isBusy('tab') || !canStart('chart')) return;
    const current = getNavigation();
    if (current.tab !== 'Week') return;
    const next = changeWeek(current, delta);
    if (next !== current || isBusy('chart')) {
      settle('chart', settlePosition(current, next, 'chart'));
    }
  }

  function begin(origin, capture, width, timestamp) {
    if (!canStart(origin) || !(width > 0)) return null;
    const state = getNavigation();
    if (origin === 'chart' && state.tab !== 'Week') return null;
    const interrupted = isBusy(origin);
    const motion = {
      origin, state, width, capture, phase: 'drag',
      start: null, gesture: { ...capture }, lastMovedAt: timestamp, release: null
    };
    motions[origin] = motion;

    function startAt(position) {
      if (!owns(motion)) return;
      motion.start = position;
      if (!motion.release?.cancelled) applyDrag(motion);
      if (motion.release) finishDrag(motion);
    }

    if (interrupted) {
      // Read the native presentation position after stopping the spring.
      // Move/release events can arrive before that asynchronous result.
      values[origin].stopAnimation(position => startAt(position - trackBase(state, origin)));
    } else {
      startAt(restPosition(state, origin));
    }
    return motion;
  }

  function applyDrag(motion) {
    if (!owns(motion) || motion.start === null || reduceMotion()) return;
    const position = dragPosition(
      motion.state, motion.origin, motion.gesture.dx, motion.width, motion.start
    );
    values[motion.origin].setValue(trackBase(motion.state, motion.origin) + position);
    if (motion.origin === 'tab') onTabPreview(previewTab(position));
  }

  function updateGesture(motion, gesture) {
    // PanResponder zeroes dx/dy on grant. Restore the initial touch slop.
    motion.gesture = {
      dx: motion.capture.dx + gesture.dx,
      dy: motion.capture.dy + gesture.dy,
      vx: gesture.vx,
      vy: gesture.vy
    };
  }

  function move(motion, gesture, timestamp) {
    if (!motion || !owns(motion) || motion.release) return;
    updateGesture(motion, gesture);
    motion.lastMovedAt = timestamp;
    applyDrag(motion);
  }

  function end(motion, gesture, timestamp, cancelled = false) {
    if (!motion || !owns(motion) || motion.release) return;
    if (!cancelled) updateGesture(motion, gesture);
    motion.release = { timestamp, cancelled };
    if (motion.start !== null) finishDrag(motion);
  }

  function finishDrag(motion) {
    const { state, origin, width, start, release, lastMovedAt } = motion;
    const gesture = {
      ...motion.gesture,
      vx: releaseVelocity(motion.gesture.vx, release.timestamp, lastMovedAt),
      vy: releaseVelocity(motion.gesture.vy, release.timestamp, lastMovedAt)
    };
    const position = dragPosition(state, origin, gesture.dx, width, start);
    const next = release.cancelled ? state : navigationAfterSwipe(state, origin, gesture, width, start);
    const target = settlePosition(state, next, origin);
    const velocity = release.cancelled ? 0 : springVelocity(gesture.vx, width, position, target);
    settle(origin, target, velocity);
  }

  return {
    isBusy, canStart, begin, move, end, navigateTab, navigateWeek, syncNavigation,
    dispose: () => { stop('tab'); stop('chart'); }
  };
}

module.exports = { createSwipeMotion };
