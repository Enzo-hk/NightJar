import React, { useState, useEffect, useRef, useMemo } from 'react';
import { View, Text, Pressable, StatusBar, AppState, Alert, StyleSheet, PanResponder, TextInput } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as store from './src/storage/sessions';
import Sleep from './src/screens/Sleep';
import Week from './src/screens/Week';
import { colors as c } from './src/theme';
const { shouldCaptureTabSwipe, selectTab, changeWeek, navigationAfterSwipe } = require('./src/navigation/tabSwipe');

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

  function setSelectedDay(update) {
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

        return !startedVertically &&
          !hadMultipleTouches &&
          !TextInput.State.currentlyFocusedInput() &&
          shouldCaptureTabSwipe(gesture);
      },
      onPanResponderStart: (_, gesture) => {
        if (gesture.numberActiveTouches > 1) hadMultipleTouches = true;
      },
      onPanResponderRelease: (_, gesture) => {
        if (hadMultipleTouches) return;
        const origin = swipeOrigin.current;
        const { dx, dy } = gesture;
        setNavigation(state => navigationAfterSwipe(state, origin, { dx, dy }));
      }
    });
  }, []);
  const active = rows.find(r => r.end === null);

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
      <View style={s.content} {...(ready && !error ? horizontalSwipe.panHandlers : {})}>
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
        ) : tab === 'Sleep' ? (
          <Sleep
            active={active}
            now={now}
            busy={busy}
            onToggle={() =>
              mutate(() =>
                active ? store.stop(active.id, Date.now()) : store.start(Date.now())
              )
            }
          />
        ) : (
          <Week
            sessions={rows}
            offset={offset}
            onChangeWeek={delta => setNavigation(state => changeWeek(state, delta))}
            onChartTouchStart={markChartSwipe}
            selectedDay={selectedDay}
            setSelectedDay={setSelectedDay}
            now={now}
            busy={busy}
            onRemove={id => mutate(() => store.remove(id))}
            onEdit={(...args) => mutate(() => store.edit(...args))}
          />
        )}
      </View>
      <View style={s.tabs}>
        {['Sleep', 'Week'].map(t => (
          <Pressable
            key={t}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === t }}
            onPress={() => setNavigation(state => selectTab(state, t))}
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
    flex: 1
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
