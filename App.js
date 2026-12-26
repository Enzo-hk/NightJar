import React, { useState, useEffect, useRef, useMemo, useLayoutEffect, useCallback } from 'react';
import { View, Text, Pressable, StatusBar, AppState, Alert, StyleSheet, PanResponder, TextInput, Animated, AccessibilityInfo, I18nManager, useAnimatedValue, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as store from './src/storage/sessions';
import Sleep from './src/screens/Sleep';
import Week from './src/screens/Week';
import { colors as c } from './src/theme';
const { timerState } = require('./src/domain/sleep');
const { shouldCaptureTabSwipe, startsVertically, previewWeekDelta } = require('./src/navigation/tabSwipe');
const { createSwipeMotion } = require('./src/navigation/swipeMotion');

const tabInset = 4;

function TabIndicator({ tab, reduceMotion }) {
  const target = tab === 'Week' ? 1 : 0;
  const progress = useAnimatedValue(target);
  const translateX = useMemo(() => progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', I18nManager.isRTL ? '-100%' : '100%']
  }), [progress]);

  useLayoutEffect(() => {
    if (reduceMotion) {
      progress.setValue(target);
      return;
    }
    // Retarget the same JS spring without stopping it so the next spring
    // inherits both the current position and velocity.
    Animated.spring(progress, {
      toValue: target,
      stiffness: 900,
      damping: 51,
      mass: 1,
      useNativeDriver: false,
      isInteraction: false
    }).start();
  }, [progress, target, reduceMotion]);

  return (
    <View pointerEvents="none" style={s.indicatorTrack}>
      <Animated.View style={[s.indicator, { transform: [{ translateX }] }]} />
    </View>
  );
}

function Main() {
  const [rows, setRows] = useState([]),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false),
    [navigation, setNavigation] = useState({
      tab: 'Sleep',
      offset: 0,
      selectedDay: null
    }),
    [now, setNow] = useState(Date.now());
  const { tab, offset, selectedDay } = navigation;
  const lock = useRef(false);
  const swipeOrigin = useRef('tab');
  const currentNavigation = useRef(navigation);
  const tabProgress = useRef(new Animated.Value(0)).current;
  const chartProgress = useRef(new Animated.Value(0)).current;
  const [visualTab, setVisualTab] = useState('Sleep');
  const [visualWeekOffset, setVisualWeekOffset] = useState(0);
  const renderedNavigation = useRef(navigation);
  const reduceMotion = useRef(false);
  const [reduceMotionEnabled, setReduceMotionEnabled] = useState(false);
  const { width: windowWidth } = useWindowDimensions();
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const pageWidth = measuredWidth || windowWidth;
  const widths = useRef({ tab: pageWidth, chart: 0 });
  const tabTranslate = useMemo(() => Animated.multiply(tabProgress, pageWidth), [tabProgress, pageWidth]);

  useLayoutEffect(() => {
    widths.current.tab = pageWidth;
  }, [pageWidth]);

  const commitNavigation = useCallback(next => {
    currentNavigation.current = next;
    setNavigation(next);
  }, []);

  const motion = useMemo(() => createSwipeMotion({
    values: { tab: tabProgress, chart: chartProgress },
    spring: Animated.spring,
    getNavigation: () => currentNavigation.current,
    commitNavigation,
    onTabPreview: setVisualTab,
    reduceMotion: () => reduceMotion.current
  }), [tabProgress, chartProgress, commitNavigation]);

  useLayoutEffect(() => {
    const previous = renderedNavigation.current;
    renderedNavigation.current = navigation;
    motion.syncNavigation(previous, navigation);
    if (previous.tab !== navigation.tab || previous.offset !== navigation.offset) {
      setVisualWeekOffset(navigation.offset);
    }
  }, [navigation, motion]);

  useEffect(() => {
    let mounted = true;
    const chartListener = chartProgress.addListener(({ value }) => {
      if (!mounted) return;
      const { offset } = currentNavigation.current;
      const delta = motion.isBusy('chart') ? previewWeekDelta(value + offset) : 0;
      setVisualWeekOffset(Math.min(0, offset + delta));
    });
    function updateReduceMotion(value) {
      if (!mounted) return;
      reduceMotion.current = value;
      setReduceMotionEnabled(value);
    }
    AccessibilityInfo.isReduceMotionEnabled().then(updateReduceMotion).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', updateReduceMotion);
    return () => {
      mounted = false;
      subscription.remove();
      chartProgress.removeListener(chartListener);
      motion.dispose();
    };
  }, [chartProgress, motion]);

  function navigateTab(nextTab) {
    motion.navigateTab(nextTab);
  }

  function navigateWeek(delta) {
    motion.navigateWeek(delta);
  }

  function setSelectedDay(update) {
    if (motion.isBusy()) return;
    const state = currentNavigation.current;
    const date = typeof update === 'function' ? update(state.selectedDay) : update;
    if (date !== state.selectedDay) commitNavigation({ ...state, selectedDay: date });
  }

  function markChartSwipe() {
    swipeOrigin.current = 'chart';
  }

  const horizontalSwipe = useMemo(() => {
    let hadMultipleTouches = false;
    let startedVertically = false;
    let capture = null;
    let drag = null;

    const timestamp = event => event.nativeEvent.timestamp ?? Date.now();
    const gestureOrigin = () => swipeOrigin.current === 'chart' &&
      currentNavigation.current.tab === 'Week' && !motion.isBusy('tab') ? 'chart' : 'tab';

    return PanResponder.create({
      onStartShouldSetPanResponderCapture: (_, gesture) => {
        if (gesture.numberActiveTouches === 1) {
          hadMultipleTouches = false;
          startedVertically = false;
          capture = null;
          // The chart's start-capture handler can override this for the same touch.
          swipeOrigin.current = 'tab';
        } else {
          hadMultipleTouches = true;
        }
        return false;
      },
      onMoveShouldSetPanResponderCapture: (event, gesture) => {
        if (startsVertically(gesture)) startedVertically = true;
        const origin = gestureOrigin();
        const canCapture = motion.canStart(origin) &&
          !startedVertically &&
          !hadMultipleTouches &&
          !TextInput.State.currentlyFocusedInput() &&
          shouldCaptureTabSwipe(gesture) && widths.current[origin] > 0;
        if (canCapture) {
          capture = {
            origin, timestamp: timestamp(event),
            dx: gesture.dx, dy: gesture.dy, vx: gesture.vx, vy: gesture.vy
          };
        }
        return canCapture;
      },
      onPanResponderGrant: (event, gesture) => {
        const initial = capture || { ...gesture, origin: gestureOrigin(), timestamp: timestamp(event) };
        drag = motion.begin(initial.origin, initial, widths.current[initial.origin], initial.timestamp);
      },
      onPanResponderStart: (_, gesture) => {
        if (gesture.numberActiveTouches > 1) hadMultipleTouches = true;
      },
      onPanResponderMove: (event, gesture) => {
        if (!hadMultipleTouches) motion.move(drag, gesture, timestamp(event));
      },
      onPanResponderRelease: (event, gesture) => {
        motion.end(drag, gesture, timestamp(event), hadMultipleTouches);
        drag = null;
      },
      onPanResponderTerminate: (event, gesture) => {
        motion.end(drag, gesture, timestamp(event), true);
        drag = null;
      }
    });
  }, [motion]);
  const { active, action } = timerState(rows, now);

  async function load() {
    try {
      setRows(await store.list());
      setReady(true);
      setError(false);
    } catch (e) {
      setError(true);
    }
  }

  useEffect(() => {
    load();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        setNow(Date.now());
        if (!lock.current) load();
      }
    });
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);

  async function mutate(fn) {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    try {
      await fn();
      setRows(await store.list());
      setNow(Date.now());
      return true;
    } catch (e) {
      Alert.alert('Unable to save', String(e.message));
      await load();
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={s.root}>
      <StatusBar barStyle="light-content" backgroundColor="#000" />
      <View
        style={s.content}
        onLayout={event => setMeasuredWidth(event.nativeEvent.layout.width)}
        {...(ready && !error ? horizontalSwipe.panHandlers : {})}
      >
        {error || !ready ? (
          <View style={s.center}>
            <Text style={s.text}>
              {error ? 'Could not open sleep history.' : 'Loading sleep history…'}
            </Text>
            {error && (
              <Pressable onPress={load}>
                <Text style={s.text}>Retry</Text>
              </Pressable>
            )}
          </View>
        ) : (
          <Animated.View style={[s.pager, {
            width: pageWidth * 2,
            transform: [{ translateX: tabTranslate }]
          }]}>
            <View
              style={{ width: pageWidth }}
              pointerEvents={tab === 'Sleep' ? 'auto' : 'none'}
              importantForAccessibility={tab === 'Sleep' ? 'auto' : 'no-hide-descendants'}
              accessibilityElementsHidden={tab !== 'Sleep'}
            >
              <Sleep
                active={active}
                action={action}
                now={now}
                busy={busy}
                onToggle={() => {
                  if (action === 'review') return navigateTab('Week');
                  mutate(() =>
                    active ? store.stop(active.id, Date.now()) : store.start(Date.now())
                  );
                }}
              />
            </View>
            <View
              style={{ width: pageWidth }}
              pointerEvents={tab === 'Week' ? 'auto' : 'none'}
              importantForAccessibility={tab === 'Week' ? 'auto' : 'no-hide-descendants'}
              accessibilityElementsHidden={tab !== 'Week'}
            >
              <Week
                sessions={rows}
                offset={offset}
                previewOffset={visualWeekOffset}
                onChangeWeek={navigateWeek}
                chartProgress={chartProgress}
                onChartLayout={width => { widths.current.chart = width; }}
                isVisible={tab === 'Week'}
                onChartTouchStart={markChartSwipe}
                selectedDay={selectedDay}
                setSelectedDay={setSelectedDay}
                now={now}
                busy={busy}
                onRemove={id => mutate(() => store.remove(id))}
                onEdit={(...args) => mutate(() => store.edit(...args))}
              />
            </View>
          </Animated.View>
        )}
      </View>
      <View style={s.tabs}>
        <TabIndicator tab={visualTab} reduceMotion={reduceMotionEnabled} />
        {['Sleep', 'Week'].map(t => (
          <Pressable
            key={t}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === t }}
            onPress={() => navigateTab(t)}
            style={s.tab}
          >
            <Text style={[s.text, { color: visualTab === t ? c.text : c.muted }]}>
              {t}
            </Text>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Main />
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: c.background
  },
  content: {
    flex: 1,
    overflow: 'hidden'
  },
  pager: {
    flex: 1,
    flexDirection: 'row'
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16
  },
  text: {
    color: c.text,
    fontSize: 16
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: c.surface,
    borderRadius: 40,
    marginHorizontal: 24,
    marginBottom: 12,
    padding: tabInset,
    overflow: 'hidden'
  },
  indicatorTrack: {
    ...StyleSheet.absoluteFill,
    margin: tabInset
  },
  indicator: {
    width: '50%',
    flex: 1,
    borderRadius: 40,
    backgroundColor: '#38383D'
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    padding: 14,
    borderRadius: 40
  }
});
