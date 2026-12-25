import React from 'react';
import { View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { colors as c } from '../theme';
const { format, elapsed } = require('../domain/sleep');

export default function Sleep({ active, now, busy, onToggle }) {
  const { width } = useWindowDimensions();

  return (
    <View style={s.root}>
      <Text style={s.heading}>Sleep</Text>
      <View style={s.center}>
        <Text style={s.label}>
          {active ? 'Recording sleep' : 'Ready for bed'}
        </Text>
        <Text
          adjustsFontSizeToFit
          numberOfLines={1}
          style={[s.timer, { fontSize: Math.min(width * .19, 90) }]}
        >
          {format(active ? elapsed(active.start, now) : 0)}
        </Text>
        <Text style={s.label}>
          {active
            ? 'Started at ' + new Date(active.start).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit'
              })
            : 'Start when you go to bed.'}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={onToggle}
        style={[s.button, busy && { opacity: .5 }]}
      >
        <Text style={s.action}>
          {busy ? 'Saving…' : active ? 'Wake up' : 'Start sleeping'}
        </Text>
      </Pressable>
      <Text style={s.hint}>Saved on this device · Works offline</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    padding: 24
  },
  heading: {
    fontSize: 34,
    color: c.text
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12
  },
  timer: {
    color: c.text,
    fontWeight: '300',
    fontVariant: ['tabular-nums'],
    width: '100%',
    textAlign: 'center'
  },
  label: {
    color: c.muted,
    fontSize: 15
  },
  button: {
    backgroundColor: c.surface,
    borderRadius: 40,
    padding: 22,
    alignItems: 'center'
  },
  action: {
    color: c.accent,
    fontSize: 19,
    fontWeight: '600'
  },
  hint: {
    color: c.muted,
    textAlign: 'center',
    marginTop: 16,
    fontSize: 12
  }
});
