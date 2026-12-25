import React, { useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors as c } from '../theme';
const { replaceDatePart, datePickerProps, sessionEditError, boundaryAdjustment } = require('../domain/sessionEdit');

const displayDate = ms => new Date(ms).toLocaleDateString(undefined, {
  month: 'short',
  day: 'numeric',
  year: 'numeric'
});
const displayTime = ms => new Date(ms).toLocaleTimeString(undefined, {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23'
});
const duration = ms => `${Math.floor(ms / 3600000)}h ${Math.floor(ms / 60000) % 60}m`;

export default function SessionEditor({ session, sessions, busy, onCancel, onSave }) {
  const [draft, setDraft] = useState({ start: session.start, end: session.end });
  const [picker, setPicker] = useState(null);
  const insets = useSafeAreaInsets();
  const error = sessionEditError(draft.start, draft.end, sessions, session.id);
  const adjustment = error && boundaryAdjustment(draft, sessions, session.id);

  function updatePart(endpoint, part, value) {
    setDraft(current => ({
      ...current,
      [endpoint]: replaceDatePart(current[endpoint], value, part)
    }));
  }

  function openPicker(endpoint, part) {
    if (busy) return;

    const options = part === 'date'
      ? datePickerProps(draft, endpoint, sessions, Date.now())
      : { value: new Date(draft[endpoint]) };
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        ...options,
        mode: part,
        display: part === 'date' ? 'calendar' : 'clock',
        is24Hour: true,
        positiveButton: { textColor: c.accent },
        negativeButton: { textColor: c.accent },
        onValueChange: (_, selected) => updatePart(endpoint, part, selected),
        onError: () => Alert.alert('Unable to open picker', 'Please try again.')
      });
      return;
    }

    // On iOS, keep the platform picker and its confirmation in this same sheet.
    setPicker({ endpoint, part, options });
  }

  function confirmPicker() {
    updatePart(picker.endpoint, picker.part, picker.options.value);
    setPicker(null);
  }

  function field(endpoint, part) {
    const value = part === 'date' ? displayDate(draft[endpoint]) : displayTime(draft[endpoint]);
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Edit ${endpoint} ${part}, ${value}`}
        disabled={busy}
        onPress={() => openPicker(endpoint, part)}
        style={({ pressed }) => [s.field, part === 'date' && s.dateField, pressed && s.pressed]}
      >
        <View style={s.fieldText}>
          <Text style={s.fieldLabel}>{part === 'date' ? 'Date' : 'Time'}</Text>
          <Text style={s.value}>{value}</Text>
        </View>
        <Text accessible={false} style={s.chevron}>⌄</Text>
      </Pressable>
    );
  }

  function requestClose() {
    if (busy) return;
    if (picker) setPicker(null);
    else onCancel();
  }

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      onRequestClose={requestClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={s.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessible={false}
          disabled={busy}
          onPress={requestClose}
        />
        <View
          accessibilityViewIsModal
          style={[s.sheet, { paddingBottom: Math.max(insets.bottom, 14) + 10 }]}
        >
          <View style={s.handle} />
          <ScrollView
            bounces={false}
            style={s.scrollBody}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={s.body}
          >
            {picker ? (
              <>
                <Text accessibilityRole="header" style={s.title}>
                  Select {picker.endpoint} {picker.part}
                </Text>
                <DateTimePicker
                  {...picker.options}
                  mode={picker.part}
                  display={picker.part === 'date' ? 'inline' : 'spinner'}
                  themeVariant="dark"
                  is24Hour
                  onValueChange={(_, value) => {
                    if (value) setPicker(current => current && {
                      ...current, options: { ...current.options, value }
                    });
                  }}
                  style={s.iosPicker}
                />
              </>
            ) : (
              <>
                <Text accessibilityRole="header" style={s.title}>Edit session</Text>
                <View style={s.group}>
                  <Text style={s.groupLabel}>Start</Text>
                  <View style={s.row}>{field('start', 'date')}{field('start', 'time')}</View>
                </View>
                <View style={s.group}>
                  <Text style={s.groupLabel}>End</Text>
                  <View style={s.row}>{field('end', 'date')}{field('end', 'time')}</View>
                </View>
                <View accessibilityLiveRegion="polite" style={s.summary}>
                  {error ? (
                    <Text style={s.error}>{error}</Text>
                  ) : (
                    <>
                      <Text style={s.groupLabel}>Duration</Text>
                      <Text style={s.duration}>{duration(draft.end - draft.start)}</Text>
                    </>
                  )}
                </View>
                {adjustment && (
                  <Pressable
                    accessibilityRole="button"
                    disabled={busy}
                    style={s.cancel}
                    onPress={() => setDraft(adjustment)}
                  >
                    <Text style={s.cancelText}>
                      {adjustment.start !== draft.start
                        ? 'Start at ' + new Date(adjustment.start).toLocaleString()
                        : 'End at ' + new Date(adjustment.end).toLocaleString()}
                    </Text>
                  </Pressable>
                )}
              </>
            )}
          </ScrollView>
          <View style={s.actions}>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={requestClose}
              style={s.cancel}
            >
              <Text style={s.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={busy || (!picker && Boolean(error))}
              onPress={picker ? confirmPicker : () => onSave(draft.start, draft.end)}
              style={[s.save, (busy || (!picker && error)) && s.disabled]}
            >
              <Text style={s.saveText}>{picker ? 'Done' : busy ? 'Saving…' : 'Save changes'}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: '#00000099'
  },
  sheet: {
    maxHeight: '94%',
    backgroundColor: c.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 12
  },
  handle: {
    width: 32,
    height: 4,
    borderRadius: 4,
    backgroundColor: '#66676E',
    alignSelf: 'center',
    marginBottom: 16
  },
  scrollBody: {
    flexGrow: 0,
    flexShrink: 1
  },
  body: {
    gap: 20,
    paddingBottom: 16
  },
  title: {
    fontSize: 24,
    fontWeight: '500',
    color: c.text
  },
  group: {
    gap: 8
  },
  groupLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: c.muted
  },
  row: {
    flexDirection: 'row',
    gap: 10
  },
  field: {
    flex: 1,
    minWidth: 0,
    minHeight: 64,
    backgroundColor: '#2B2C31',
    borderColor: '#424349',
    borderWidth: 1,
    borderRadius: 13,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4
  },
  dateField: {
    flex: 1.45
  },
  pressed: {
    backgroundColor: '#363943'
  },
  fieldText: {
    flex: 1,
    gap: 3
  },
  fieldLabel: {
    color: c.muted,
    fontSize: 12
  },
  value: {
    color: c.text,
    fontSize: 16,
    fontWeight: '500',
    fontVariant: ['tabular-nums']
  },
  chevron: {
    color: c.accent,
    fontSize: 16
  },
  summary: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: '#393A3F',
    paddingTop: 16,
    minHeight: 48,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8
  },
  duration: {
    color: c.text,
    fontSize: 20,
    fontWeight: '500',
    fontVariant: ['tabular-nums']
  },
  error: {
    flexShrink: 1,
    color: '#FFB4AB',
    fontSize: 14
  },
  iosPicker: {
    alignSelf: 'stretch'
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  cancel: {
    minHeight: 48,
    minWidth: 86,
    alignItems: 'center',
    justifyContent: 'center'
  },
  cancelText: {
    color: c.accent,
    fontSize: 16
  },
  save: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.accent,
    borderRadius: 28,
    paddingHorizontal: 12
  },
  saveText: {
    color: '#171B30',
    fontSize: 16,
    fontWeight: '600'
  },
  disabled: {
    opacity: .42
  }
});
