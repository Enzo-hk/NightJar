import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { colors as c } from '../theme';
const { format, elapsed } = require('../domain/sleep');

function Stopwatch({ start, now }) {
  const [time, setTime] = useState(now);
  useEffect(() => {
    setTime(now);
    const timer = setInterval(() => setTime(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [now]);
  return format(elapsed(start, time));
}

export default function Sleep({ active, action, now, busy, onToggle }) {
  const { width } = useWindowDimensions();
  const disabled = busy || action === 'wait';
  let detail = 'Start when you go to bed.';
  if (action === 'review') detail = 'Check the dates of your saved sessions.';
  else if (active && now < active.start) detail = 'Check your device time.';
  else if (active) {
    detail = 'Started at ' + new Date(active.start).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  return (
    <View style={s.root}>
      <Text style={s.heading}>Sleep</Text>
      <View style={s.center}>
        <Text style={s.label}>
          {active ? 'Recording sleep' : action === 'review' ? 'Session conflict' : 'Ready for bed'}
        </Text>
        <Text
          adjustsFontSizeToFit
          numberOfLines={1}
          style={[s.timer, { fontSize: Math.min(width * .19, 90) }]}
        >
          {active ? <Stopwatch start={active.start} now={now} /> : format(0)}
        </Text>
        <Text style={s.label}>{detail}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPress={onToggle}
        style={[s.button, disabled && { opacity: .5 }]}
      >
        <Text style={s.action}>
          {busy ? 'Saving…' : action === 'review' ? 'Review sessions' : active ? 'Wake up' : 'Start sleeping'}
        </Text>
      </Pressable>
      <Text style={s.hint}>Saved on this device · Works offline</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, padding: 24 },
  heading: { fontSize: 34, color: c.text },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  timer: {
    color: c.text,
    fontWeight: '300',
    fontVariant: ['tabular-nums'],
    width: '100%',
    textAlign: 'center'
  },
  label: { color: c.muted, fontSize: 15 },
  button: {
    backgroundColor: c.surface,
    borderRadius: 40,
    padding: 22,
    alignItems: 'center'
  },
  action: { color: c.accent, fontSize: 19, fontWeight: '600' },
  hint: { color: c.muted, textAlign: 'center', marginTop: 16, fontSize: 12 }
});
