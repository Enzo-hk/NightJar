import React, { useState, useRef, useMemo, useEffect } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet, TextInput, Alert, Animated } from 'react-native';
import { colors as c } from '../theme';
const { week, toggleDaySelection, weekSummary, weekChartScale } = require('../domain/sleep');
const duration = ms => `${Math.floor(ms / 3600000)}h ${Math.floor(ms / 60000) % 60}m`;
const CHART_HEIGHT = 190;
const CHART_TOP = 7;
const CHART_LABEL_SPACE = 22;
const CHART_PLOT_HEIGHT = CHART_HEIGHT - CHART_TOP - CHART_LABEL_SPACE;
const CHART_AXIS_WIDTH = 28;
const CHART_GAP = 5;
const AXIS_LABEL_HEIGHT = 14;

export default function Week({
  sessions, now, busy, onRemove, onEdit, offset, onChangeWeek,
  onChartTouchStart, selectedDay, setSelectedDay, chartProgress, onChartLayout, isVisible
}) {
  const [editing, setEditing] = useState(null);
  const [chartWidth, setChartWidth] = useState(0);
  const scroll = useRef(null);
  const chartTranslate = useMemo(
    () => Animated.multiply(Animated.subtract(chartProgress, 1), chartWidth),
    [chartProgress, chartWidth]
  );

  useEffect(() => {
    if (!isVisible) {
      setEditing(null);
      scroll.current?.scrollTo({ y: 0, animated: false });
    }
  }, [isVisible]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const days = week(sessions, new Date(now), offset);
  const { total, selected, ms } = weekSummary(days, selectedDay);
  const clearSelection = () => setSelectedDay(null);
  const start = days[0].date,
    end = new Date(days[6].date);
  end.setDate(end.getDate() + 1);
  const rows = sessions.filter(r => r.end !== null && r.end >= +start && r.end < +end);

  function renderChart(chartOffset, interactive) {
    const chartDays = interactive ? days : week(sessions, new Date(now), chartOffset);
    const { max, ticks } = weekChartScale(chartDays);
    const tickY = hours => (1 - hours / max) * CHART_PLOT_HEIGHT;
    // Keep every gridline, but thin out labels if the scale becomes crowded.
    const labelEvery = Math.max(1, Math.ceil(AXIS_LABEL_HEIGHT / (CHART_PLOT_HEIGHT * 2 / max)));
    const labelTicks = ticks.filter((n, i) => n === max || (i % labelEvery === 0 && max - n >= labelEvery * 2));

    return (
      <View
        key={chartOffset}
        style={[s.chart, chartWidth > 0 && { width: chartWidth }]}
        pointerEvents={interactive ? 'auto' : 'none'}
        importantForAccessibility={interactive ? 'auto' : 'no-hide-descendants'}
        accessibilityElementsHidden={!interactive}
      >
        <View pointerEvents="none" style={s.chartGrid}>
          {ticks.map(n => (
            <View key={n} style={[s.gridLine, { top: tickY(n) }]} />
          ))}
        </View>
        <View pointerEvents="none" style={s.axis}>
          {labelTicks.map(n => (
            <Text key={n} style={[s.small, s.axisLabel, { top: tickY(n) - AXIS_LABEL_HEIGHT / 2 }]}>
              {n}h
            </Text>
          ))}
        </View>
        {chartDays.map(d => {
          const isSelected = interactive && selectedDay === +d.date;

          return (
            <Pressable
              key={+d.date}
              style={s.column}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${d.date.toDateString()}: ${d.count ? duration(d.ms) : 'No recording'}`}
              accessibilityHint={isSelected ? 'Show weekly average' : 'Show sleep duration for this day'}
              onPress={() => setSelectedDay(value => toggleDaySelection(value, +d.date))}
            >
              <View style={[s.track, isSelected && s.selectedTrack]}>
                <View
                  style={{
                    height: `${d.ms / 3600000 / max * 100}%`,
                    backgroundColor: c.accent,
                    borderRadius: 5,
                    opacity: interactive && selected && !isSelected ? .4 : 1
                  }}
                />
              </View>
              <Text style={[s.small, isSelected && s.selectedDay]}>
                {d.date.toLocaleDateString('en', { weekday: 'short' })}
              </Text>
            </Pressable>
          );
        })}
      </View>
    );
  }

  return (
    <ScrollView ref={scroll} contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false}>
      <Pressable
        style={s.root}
        accessible={false}
        focusable={false}
        onPress={clearSelection}
      >
        <Text style={s.heading}>Your week</Text>
        <Text style={s.label}>
          {selected
            ? (selected.count ? 'Daily sleep' : 'No recording')
            : 'Average per recorded day'}
        </Text>
        <Text style={s.big} accessibilityLiveRegion="polite">
          {ms === null ? '—' : duration(ms)}
        </Text>
        <View
          style={s.chartViewport}
          onLayout={event => {
            const width = event.nativeEvent.layout.width;
            setChartWidth(width);
            onChartLayout(width);
          }}
          onStartShouldSetResponderCapture={() => {
            onChartTouchStart();
            return false;
          }}
        >
          {chartWidth > 0 ? (
            <Animated.View style={[s.chartTrack, {
              width: chartWidth * 3,
              transform: [{ translateX: chartTranslate }]
            }]}>
              {renderChart(offset - 1, false)}
              {renderChart(offset, true)}
              {offset < 0
                ? renderChart(offset + 1, false)
                : <View style={{ width: chartWidth }} />}
            </Animated.View>
          ) : renderChart(offset, true)}
        </View>
        <View style={s.row}>
          <Pressable
            accessibilityLabel="Previous week"
            onPress={() => onChangeWeek(-1)}
            style={s.nav}
          >
            <Text style={s.link}>‹</Text>
          </Pressable>
          <Text style={s.date} accessibilityLiveRegion="polite">
            {selected
              ? selected.date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
              : `${start.toLocaleDateString()} – ${days[6].date.toLocaleDateString()}`}
          </Text>
          <Pressable
            accessibilityLabel="Next week"
            disabled={offset === 0}
            onPress={() => onChangeWeek(1)}
            style={s.nav}
          >
            <Text style={[s.link, offset === 0 && { opacity: .3 }]}>›</Text>
          </Pressable>
        </View>
        <Text style={s.label}>Total · {duration(total)}</Text>
        <Text style={s.sub}>Sessions</Text>
        {!rows.length && (
          <Text style={s.label}>No sleep recorded this week.</Text>
        )}
        {rows.map(r => (
          <View key={r.id} style={s.session}>
            <Text style={s.text}>
              {new Date(r.end).toLocaleDateString()} · {duration(r.end - r.start)}
            </Text>
            <Text style={s.small}>
              {new Date(r.start).toLocaleString()} – {new Date(r.end).toLocaleString()}
            </Text>
            <View style={s.row}>
              <Pressable
                disabled={busy}
                onPress={() => {
                  clearSelection();
                  setEditing(r.id);
                  setFrom(new Date(r.start).toISOString());
                  setTo(new Date(r.end).toISOString());
                }}
              >
                <Text style={s.link}>Edit</Text>
              </Pressable>
              <Pressable
                disabled={busy}
                onPress={() => {
                  clearSelection();
                  Alert.alert('Delete session?', 'This cannot be undone.', [
                    { text: 'Cancel' },
                    {
                      text: 'Delete',
                      style: 'destructive',
                      onPress: () => onRemove(r.id)
                    }
                  ]);
                }}
              >
                <Text style={s.link}>Delete</Text>
              </Pressable>
            </View>
            {editing === r.id && (
              <View style={{ gap: 10 }}>
                <Text style={s.small}>Start and end (ISO 8601, UTC)</Text>
                <TextInput
                  accessibilityLabel="Start timestamp"
                  onPressIn={clearSelection}
                  onFocus={clearSelection}
                  style={s.input}
                  value={from}
                  onChangeText={setFrom}
                  autoCapitalize="none"
                />
                <TextInput
                  accessibilityLabel="End timestamp"
                  onPressIn={clearSelection}
                  onFocus={clearSelection}
                  style={s.input}
                  value={to}
                  onChangeText={setTo}
                  autoCapitalize="none"
                />
                <Pressable
                  disabled={busy}
                  onPress={async () => {
                    clearSelection();
                    if (await onEdit(r.id, Date.parse(from), Date.parse(to))) setEditing(null);
                  }}
                >
                  <Text style={s.link}>Save changes</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    clearSelection();
                    setEditing(null);
                  }}
                >
                  <Text style={s.link}>Cancel</Text>
                </Pressable>
              </View>
            )}
          </View>
        ))}
      </Pressable>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  scrollContent: {
    flexGrow: 1
  },
  root: {
    flexGrow: 1,
    padding: 24,
    gap: 16
  },
  heading: {
    fontSize: 34,
    color: c.text
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12
  },
  nav: {
    padding: 12
  },
  link: {
    color: c.accent,
    fontSize: 16,
    paddingVertical: 8
  },
  label: {
    color: c.muted,
    fontSize: 14
  },
  date: {
    flex: 1,
    textAlign: 'center',
    color: c.text,
    fontSize: 15
  },
  big: {
    color: c.text,
    fontSize: 48,
    fontWeight: '300'
  },
  chartViewport: {
    height: CHART_HEIGHT,
    overflow: 'hidden'
  },
  chartTrack: {
    flexDirection: 'row'
  },
  chart: {
    height: CHART_HEIGHT,
    paddingTop: CHART_TOP,
    flexDirection: 'row',
    gap: CHART_GAP
  },
  chartGrid: {
    position: 'absolute',
    top: CHART_TOP,
    left: CHART_AXIS_WIDTH + CHART_GAP,
    right: 0,
    height: CHART_PLOT_HEIGHT
  },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: c.text,
    opacity: .18
  },
  axis: {
    width: CHART_AXIS_WIDTH,
    height: CHART_PLOT_HEIGHT
  },
  axisLabel: {
    position: 'absolute',
    right: 0,
    lineHeight: AXIS_LABEL_HEIGHT
  },
  column: {
    flex: 1,
    alignItems: 'center',
    gap: 6
  },
  track: {
    height: CHART_PLOT_HEIGHT,
    width: '75%',
    justifyContent: 'flex-end',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent'
  },
  selectedTrack: {
    borderColor: c.accent
  },
  selectedDay: {
    color: c.accent,
    fontWeight: '600'
  },
  small: {
    color: c.muted,
    fontSize: 11
  },
  sub: {
    color: c.text,
    fontSize: 22,
    marginTop: 10
  },
  session: {
    backgroundColor: c.surface,
    borderRadius: 16,
    padding: 16,
    gap: 8
  },
  text: {
    color: c.text,
    fontSize: 16
  },
  input: {
    color: c.text,
    borderColor: c.muted,
    borderWidth: 1,
    padding: 10,
    borderRadius: 8
  }
});
