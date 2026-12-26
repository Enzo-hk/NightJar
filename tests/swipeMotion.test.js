const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createSwipeMotion } = require('../src/navigation/swipeMotion');

const sleep = { tab: 'Sleep', offset: 0, selectedDay: null };
const week = { tab: 'Week', offset: 0, selectedDay: null };
const gesture = (dx, vx = 0) => ({ dx, dy: 0, vx, vy: 0 });

function harness(initial = sleep, reduce = false) {
  let navigation = initial;
  let preview = initial.tab;
  const springs = [];
  const reads = [];
  function track(position) {
    return {
      position, animation: null,
      setValue(value) {
        this.stopAnimation();
        this.position = value;
      },
      stopAnimation(callback) {
        const previous = this.animation;
        this.animation = null;
        previous?.callback({ finished: false });
        if (callback) reads.push(() => callback(this.position));
      }
    };
  }
  const values = { tab: track(initial.tab === 'Week' ? -1 : 0), chart: track(0 - initial.offset) };
  const motion = createSwipeMotion({
    values,
    spring(value, config) {
      return {
        start(callback) {
          value.stopAnimation();
          const animation = { value, config, callback };
          value.animation = animation;
          springs.push(animation);
        }
      };
    },
    getNavigation: () => navigation,
    onTabPreview: tab => { preview = tab; },
    commitNavigation(next) {
      const previous = navigation;
      navigation = next;
      motion.syncNavigation(previous, next);
    },
    reduceMotion: () => reduce
  });
  function complete(animation = springs.at(-1)) {
    if (animation.value.animation === animation) {
      animation.value.animation = null;
      animation.value.position = animation.config.toValue;
    }
    animation.callback({ finished: true });
  }
  return { motion, values, springs, reads, complete, nav: () => navigation, preview: () => preview };
}

test('tab taps retarget the indicator immediately, even before the page commits', () => {
  const h = harness();
  h.motion.navigateTab('Week');
  assert.equal(h.preview(), 'Week');
  assert.equal(h.nav(), sleep);
  h.motion.navigateTab('Sleep');
  assert.equal(h.preview(), 'Sleep');
  h.complete(h.springs[0]);
  assert.equal(h.preview(), 'Sleep');
  h.complete();
  assert.equal(h.nav(), sleep);
});

test('the indicator reverses across halfway and follows cancellation or a short fling', () => {
  const h = harness();
  const drag = h.motion.begin('tab', gesture(-12), 400, 10);
  h.motion.move(drag, gesture(-188), 20);
  assert.equal(h.preview(), 'Week');
  h.motion.move(drag, gesture(-187), 30);
  assert.equal(h.preview(), 'Sleep');
  h.motion.move(drag, gesture(-200), 40);
  assert.equal(h.preview(), 'Week');
  h.motion.end(drag, gesture(-200), 50, true);
  assert.equal(h.preview(), 'Sleep');
  h.complete();
  const flick = h.motion.begin('tab', gesture(-15, -.8), 400, 60);
  h.motion.end(flick, gesture(0, -.8), 70);
  assert.equal(h.preview(), 'Week');
});

test('capture movement is retained when PanResponder resets dx at grant', () => {
  const h = harness();
  const drag = h.motion.begin('tab', gesture(-15, -.8), 400, 10);
  assert.equal(h.values.tab.position, -15 / 400);
  h.motion.end(drag, gesture(0, -.8), 20);
  assert.equal(h.springs[0].config.toValue, -1);
  assert.equal(h.springs[0].config.velocity, -2);
  assert.equal(h.nav(), sleep);
  h.complete();
  assert.deepEqual(h.nav(), week);
});

test('holding a short flick before release snaps back without stale momentum', () => {
  const h = harness();
  const drag = h.motion.begin('tab', gesture(-15, -.8), 400, 10);
  h.motion.end(drag, gesture(0, -.8), 200);
  assert.equal(h.springs[0].config.toValue, 0);
  assert.equal(h.springs[0].config.velocity, 0);
  h.complete();
  assert.equal(h.nav(), sleep);
});

test('interrupting a spring reads its visual position and rejects stale completion', () => {
  const h = harness();
  h.motion.navigateTab('Week');
  const stale = h.springs[0];
  h.values.tab.position = -.7;
  const drag = h.motion.begin('tab', gesture(12, .8), 400, 20);
  h.reads.shift()();
  assert.equal(h.values.tab.position, -.7 + 12 / 400);
  h.complete(stale);
  assert.equal(h.nav(), sleep);
  h.motion.move(drag, gesture(100, .8), 30);
  h.motion.end(drag, gesture(100, .8), 40);
  assert.equal(h.springs.at(-1).config.toValue, 0);
  h.complete();
  assert.equal(h.nav(), sleep);
  assert.equal(h.motion.isBusy(), false);
});

test('a fast release before the interrupted native value arrives is not lost', () => {
  const h = harness(week);
  h.motion.navigateWeek(-1);
  h.values.chart.position = .7;
  const drag = h.motion.begin('chart', gesture(-12, -.8), 400, 20);
  h.motion.move(drag, gesture(-20, -.8), 30);
  h.motion.end(drag, gesture(-20, -.8), 40);
  assert.equal(h.springs.length, 1);
  h.reads.shift()();
  assert.equal(h.springs.at(-1).config.toValue, 0);
  h.complete();
  assert.equal(h.nav(), week);
});

test('a chart fling keeps the destination centered after committing the week', () => {
  const selected = { ...week, selectedDay: 123 };
  const h = harness(selected);
  const drag = h.motion.begin('chart', gesture(15, .8), 320, 10);
  h.motion.end(drag, gesture(0, .8), 20);
  assert.equal(h.springs[0].config.toValue, 1);
  assert.equal(h.springs[0].config.velocity, 2.5);
  h.complete();
  assert.deepEqual(h.nav(), { tab: 'Week', offset: -1, selectedDay: null });
  assert.equal(h.values.chart.position, 1);
  assert.equal(h.values.tab.position, -1);
});

test('week changes never reset the animated position when the visible pages update', () => {
  for (const reduce of [false, true]) {
    const h = harness(week, reduce);
    for (const offset of [-1, -2, -3, -2, -1, 0]) {
      h.motion.navigateWeek(offset - h.nav().offset);
      if (!reduce) {
        assert.equal(h.springs.at(-1).config.toValue + offset, 0);
        h.complete();
      }
      assert.equal(h.nav().offset, offset);
      assert.equal(h.values.chart.position + offset, 0);
      assert.equal(h.motion.isBusy(), false);
    }
  }
});

test('interrupting a spring in an older week keeps the chart under the finger', () => {
  const h = harness({ ...week, offset: -3 });
  h.motion.navigateWeek(1);
  h.values.chart.position = 2.5;
  const drag = h.motion.begin('chart', gesture(20), 400, 10);
  h.reads.shift()();
  assert.equal(h.values.chart.position, 2.55);
  h.motion.end(drag, gesture(0), 20);
  assert.equal(h.springs.at(-1).config.toValue, 3);
  h.complete();
  assert.equal(h.nav().offset, -3);
});

test('cancellation restores the committed page and preserves day selection', () => {
  const selected = { ...week, offset: -1, selectedDay: 123 };
  const h = harness(selected);
  const drag = h.motion.begin('chart', gesture(12), 400, 10);
  h.motion.move(drag, gesture(300), 20);
  h.motion.end(drag, gesture(300), 30, true);
  assert.equal(h.springs[0].config.toValue, 1);
  h.complete();
  assert.equal(h.nav(), selected);
});

test('chart completion does not reset a tab drag that started outside the chart', () => {
  const h = harness(week);
  h.motion.navigateWeek(-1);
  const chartSpring = h.springs[0];
  const drag = h.motion.begin('tab', gesture(12), 400, 10);
  h.motion.move(drag, gesture(100), 20);
  const visual = h.values.tab.position;
  h.complete(chartSpring);
  assert.equal(h.values.tab.position, visual);
  assert.equal(h.nav().offset, -1);
  h.motion.end(drag, gesture(100), 30);
  h.complete();
  assert.equal(h.nav().tab, 'Week');
  assert.equal(h.nav().offset, -1);
});

test('leaving Week invalidates an unfinished chart animation', () => {
  const h = harness(week);
  h.motion.navigateWeek(-1);
  const chartSpring = h.springs[0];
  h.motion.navigateTab('Sleep');
  h.complete();
  assert.deepEqual(h.nav(), sleep);
  h.complete(chartSpring);
  assert.deepEqual(h.nav(), sleep);
  assert.equal(h.values.chart.position, 0);
});

test('reduced motion navigates with the same fling rules and no spring or drag animation', () => {
  const h = harness(sleep, true);
  const drag = h.motion.begin('tab', gesture(-20, -.8), 400, 10);
  assert.equal(h.values.tab.position, 0);
  assert.equal(h.preview(), 'Sleep');
  h.motion.end(drag, gesture(0, -.8), 20);
  assert.equal(h.preview(), 'Week');
  assert.deepEqual(h.nav(), week);
  assert.equal(h.values.tab.position, -1);
  const chart = h.motion.begin('chart', gesture(20, .8), 320, 30);
  assert.equal(h.values.chart.position, 0);
  h.motion.end(chart, gesture(0, .8), 40);
  assert.equal(h.nav().offset, -1);
  assert.equal(h.springs.length, 0);
});
