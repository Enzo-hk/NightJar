import React, { useState, useEffect, useRef, useMemo, useLayoutEffect } from 'react';
import { View, Text, Pressable, StatusBar, AppState, Alert, StyleSheet, PanResponder, TextInput, Animated, AccessibilityInfo, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as store from './src/storage/sessions';
import Sleep from './src/screens/Sleep';
import Week from './src/screens/Week';
import { colors as c } from './src/theme';
const { timerState } = require('./src/domain/sleep');
const { shouldCaptureTabSwipe, selectTab, changeWeek, navigationAfterSwipe, tabPosition, dragPosition, settlePosition } = require('./src/navigation/tabSwipe');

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
  const settling = useRef(false);
  const reduceMotion = useRef(false);
  const { width: windowWidth } = useWindowDimensions();
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const pageWidth = measuredWidth || windowWidth;
  const widths = useRef({ tab: pageWidth, chart: 0 });
  const tabTranslate = useMemo(() => Animated.multiply(tabProgress, pageWidth), [tabProgress, pageWidth]);

  useLayoutEffect(() => {
    widths.current.tab = pageWidth;
  }, [pageWidth]);

  useLayoutEffect(() => {
    const previous = currentNavigation.current;
    currentNavigation.current = navigation;
    if (previous.offset !== navigation.offset || previous.tab !== navigation.tab) {
      chartProgress.setValue(0);
      tabProgress.setValue(tabPosition(navigation.tab));
      settling.current = false;
    }
  }, [navigation, chartProgress, tabProgress]);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (mounted) reduceMotion.current = value;
    }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', value => {
      reduceMotion.current = value;
    });
    return () => {
      mounted = false;
      subscription.remove();
      tabProgress.stopAnimation();
      chartProgress.stopAnimation();
    };
  }, [tabProgress, chartProgress]);

  function settle(origin, next) {
    if (settling.current) return;
    const current = currentNavigation.current;
    const animated = origin === 'chart' ? chartProgress : tabProgress;
    const target = settlePosition(current, next, origin);
    const changed = current !== next;
    const navigated = current.tab !== next.tab || current.offset !== next.offset;

    if (reduceMotion.current) {
      animated.setValue(origin === 'chart' ? 0 : target);
      if (changed) setNavigation(next);
      return;
    }

    settling.current = true;
    Animated.spring(animated, {
      toValue: target,
      stiffness: 280,
      damping: 30,
      mass: 1,
      overshootClamping: true,
      useNativeDriver: true
    }).start(({ finished }) => {
      if (!finished) {
        settling.current = false;
        return;
      }
      if (changed) setNavigation(next);
      // The layout effect resets the chart track after its new week renders.
      if (!navigated) settling.current = false;
    });
  }

  function navigateTab(nextTab) {
    if (settling.current) return;
    const current = currentNavigation.current;
    const next = selectTab(current, nextTab);
    if (nextTab === current.tab) {
      if (next !== current) setNavigation(next);
      return;
    }
    settle('tab', next);
  }

  function navigateWeek(delta) {
    if (settling.current) return;
    const current = currentNavigation.current;
    const next = changeWeek(current, delta);
    if (next !== current) settle('chart', next);
  }

  function setSelectedDay(update) {
    if (settling.current) return;
    setNavigation(state => {
      const date = typeof update === 'function' ? update(state.selectedDay) : update;
      return date === state.selectedDay ? state : { ...state, selectedDay: date };
    });
  }

  function markChartSwipe() {
    swipeOrigin.current = 'chart';
  }

  const horizontalSwipe = useMemo(() => {
    let hadMultipleTouches = false;
    let startedVertically = false;

    return PanResponder.create({
      onStartShouldSetPanResponderCapture: (_, gesture) => {
        if (gesture.numberActiveTouches === 1) {
          hadMultipleTouches = false;
          startedVertically = false;
          // The chart's start-capture handler can override this for the same touch.
          swipeOrigin.current = 'tab';
        } else {
          hadMultipleTouches = true;
        }
        return false;
      },
      onMoveShouldSetPanResponderCapture: (_, gesture) => {
        if (Math.abs(gesture.dy) >= 12 && Math.abs(gesture.dy) >= Math.abs(gesture.dx)) {
          startedVertically = true;
        }

        return !settling.current &&
          !startedVertically &&
          !hadMultipleTouches &&
          !TextInput.State.currentlyFocusedInput() &&
          shouldCaptureTabSwipe(gesture);
      },
      onPanResponderStart: (_, gesture) => {
        if (gesture.numberActiveTouches > 1) hadMultipleTouches = true;
      },
      onPanResponderMove: (_, gesture) => {
        if (hadMultipleTouches || settling.current || reduceMotion.current) return;
        const origin = swipeOrigin.current;
        const animated = origin === 'chart' ? chartProgress : tabProgress;
        animated.setValue(dragPosition(
          currentNavigation.current, origin, gesture.dx, widths.current[origin]
        ));
      },
      onPanResponderRelease: (_, gesture) => {
        const origin = swipeOrigin.current;
        const current = currentNavigation.current;
        const next = hadMultipleTouches
          ? current
          : navigationAfterSwipe(current, origin, gesture);
        settle(origin, next);
      },
      onPanResponderTerminate: () => settle(swipeOrigin.current, currentNavigation.current)
    });
  }, []);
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
        {['Sleep', 'Week'].map(t => (
          <Pressable
            key={t}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === t }}
            onPress={() => navigateTab(t)}
            style={[s.tab, tab === t && { backgroundColor: '#38383D' }]}
          >
            <Text style={[s.text, { color: tab === t ? c.text : c.muted }]}>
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
    padding: 4
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    padding: 14,
    borderRadius: 40
  }
});
