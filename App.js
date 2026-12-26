import React, { useState, useEffect, useRef, useMemo, useLayoutEffect, useCallback } from 'react';
import {
  View, Text, Pressable, StatusBar, AppState, Alert, StyleSheet, PanResponder, TextInput,
  Animated, AccessibilityInfo, I18nManager, useAnimatedValue, useWindowDimensions
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Sleep from './src/screens/Sleep';
import Week from './src/screens/Week';
import { colors as c } from './src/theme';
const { timerState, nextHistoryChange, toggleDaySelection } = require('./src/domain/sleep');
const { shouldCaptureTabSwipe, startsVertically, previewWeekDelta, pageVisibility } = require('./src/navigation/tabSwipe');
const { createSwipeMotion } = require('./src/navigation/swipeMotion');
const { createSessionStore } = require('./src/storage/sessions');

const store = createSessionStore();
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
  const [rows, setRows] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false),
    [navigation, setNavigation] = useState({ tab: 'Sleep', offset: 0, selectedDay: null }),
    [now, setNow] = useState(Date.now);
  const ready = rows !== null && !error;
  const { tab, offset, selectedDay } = navigation;
  const lock = useRef(false);
  const swipeOrigin = useRef('tab');
  const currentNavigation = useRef(navigation);
  const tabProgress = useAnimatedValue(0);
  const chartProgress = useAnimatedValue(0);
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

  const selectDay = useCallback(date => {
    if (motion.isBusy()) return;
    const state = currentNavigation.current;
    const selectedDay = toggleDaySelection(state.selectedDay, date);
    if (selectedDay !== state.selectedDay) commitNavigation({ ...state, selectedDay });
  }, [motion, commitNavigation]);

  const horizontalSwipe = useMemo(() => {
    let multiTouch = false;
    let vertical = false;
    let capture, drag;
    const timestamp = event => event.nativeEvent.timestamp ?? Date.now();

    function end(event, gesture, cancelled) {
      motion.end(drag, gesture, timestamp(event), cancelled);
      drag = null;
    }

    return PanResponder.create({
      onStartShouldSetPanResponderCapture: (_, gesture) => {
        multiTouch = gesture.numberActiveTouches !== 1;
        vertical = false;
        // The chart's start-capture handler can override this for the same touch.
        swipeOrigin.current = 'tab';
        return false;
      },
      onMoveShouldSetPanResponderCapture: (event, gesture) => {
        if (startsVertically(gesture)) vertical = true;
        if (multiTouch || vertical || !shouldCaptureTabSwipe(gesture)) return false;
        if (TextInput.State.currentlyFocusedInput()) return false;
        const origin = swipeOrigin.current === 'chart' &&
          currentNavigation.current.tab === 'Week' && !motion.isBusy('tab') ? 'chart' : 'tab';
        if (!motion.canStart(origin) || !(widths.current[origin] > 0)) return false;
        // PanResponder resets the gesture when it grants capture.
        capture = { ...gesture, origin, timestamp: timestamp(event) };
        return true;
      },
      onPanResponderGrant: () => {
        drag = motion.begin(capture.origin, capture, widths.current[capture.origin], capture.timestamp);
      },
      onPanResponderStart: (_, gesture) => {
        if (gesture.numberActiveTouches > 1) multiTouch = true;
      },
      onPanResponderMove: (event, gesture) => {
        if (!multiTouch) motion.move(drag, gesture, timestamp(event));
      },
      onPanResponderRelease: (event, gesture) => end(event, gesture, multiTouch),
      onPanResponderTerminate: (event, gesture) => end(event, gesture, true)
    });
  }, [motion]);

  const { active, action } = useMemo(() => timerState(rows ?? [], now), [rows, now]);

  useEffect(() => {
    if (!rows) return;
    const next = nextHistoryChange(rows, now);
    const timer = setTimeout(() => setNow(Date.now()), Math.max(1, next - Date.now()));
    return () => clearTimeout(timer);
  }, [rows, now]);

  async function refresh() {
    setRows(await store.list());
    setNow(Date.now());
    setError(false);
  }

  function load() {
    return refresh().catch(() => setError(true));
  }

  useEffect(() => {
    load();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active' && !lock.current) load();
    });
    return () => sub.remove();
  }, []);

  async function mutate(fn) {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    try {
      await fn();
      await refresh();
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

  function toggleSleep() {
    if (action === 'review') return motion.navigateTab('Week');
    mutate(() => active ? store.stop(active.id, Date.now()) : store.start(Date.now()));
  }

  return (
    <SafeAreaView style={s.root}>
      <StatusBar barStyle="light-content" backgroundColor={c.background} />
      <View
        style={s.content}
        onLayout={event => setMeasuredWidth(event.nativeEvent.layout.width)}
        {...(ready && horizontalSwipe.panHandlers)}
      >
        {!ready ? (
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
            <View style={{ width: pageWidth }} {...pageVisibility(tab === 'Sleep')}>
              <Sleep active={active} action={action} now={now} busy={busy} onToggle={toggleSleep} />
            </View>
            <View style={{ width: pageWidth }} {...pageVisibility(tab === 'Week')}>
              <Week
                sessions={rows}
                offset={offset}
                previewOffset={visualWeekOffset}
                onChangeWeek={motion.navigateWeek}
                chartProgress={chartProgress}
                onChartLayout={width => { widths.current.chart = width; }}
                isVisible={tab === 'Week'}
                onChartTouchStart={() => { swipeOrigin.current = 'chart'; }}
                selectedDay={selectedDay}
                selectDay={selectDay}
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
            onPress={() => motion.navigateTab(t)}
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
  root: { flex: 1, backgroundColor: c.background },
  content: { flex: 1, overflow: 'hidden' },
  pager: { flex: 1, flexDirection: 'row' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  text: { color: c.text, fontSize: 16 },
  tabs: {
    flexDirection: 'row',
    backgroundColor: c.surface,
    borderRadius: 40,
    marginHorizontal: 24,
    marginBottom: 12,
    padding: tabInset,
    overflow: 'hidden'
  },
  indicatorTrack: { ...StyleSheet.absoluteFill, margin: tabInset },
  indicator: { width: '50%', flex: 1, borderRadius: 40, backgroundColor: '#38383D' },
  tab: { flex: 1, alignItems: 'center', padding: 14, borderRadius: 40 }
});
