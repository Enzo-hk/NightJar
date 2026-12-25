const { isTimestamp, overlaps } = require('./sleep');

function replaceDatePart(timestamp, picked, part) {
  if (!(picked instanceof Date) || !isTimestamp(picked.getTime())) return timestamp;
  const next = new Date(timestamp);
  if (part === 'date') {
    // Change the local calendar day without losing the recorded time.
    if (next.getFullYear() !== picked.getFullYear() ||
        next.getMonth() !== picked.getMonth() || next.getDate() !== picked.getDate()) {
      next.setFullYear(picked.getFullYear(), picked.getMonth(), picked.getDate());
    }
  } else if (part === 'time') {
    // Keep original seconds when the user confirms an unchanged minute.
    if (next.getHours() !== picked.getHours() || next.getMinutes() !== picked.getMinutes()) {
      next.setHours(picked.getHours(), picked.getMinutes(), 0, 0);
    }
  }
  return next.getTime();
}

function datePickerProps(draft, endpoint, sessions, now) {
  const active = sessions.find(s => s.end === null);
  const latest = Math.min(now, active?.start ?? now);
  const max = endpoint === 'start' ? Math.min(latest, draft.end) - 1 : latest;
  // Let a legacy future-dated session be repaired even if both endpoints are wrong.
  const min = endpoint === 'end' && draft.start < max ? draft.start + 1 : undefined;
  return {
    value: new Date(Math.min(max, Math.max(min ?? -Infinity, draft[endpoint]))),
    minimumDate: min === undefined ? undefined : new Date(min),
    maximumDate: new Date(max)
  };
}

function conflict(start, end, sessions, editedId) {
  return sessions.find(s => (editedId === undefined || s.id !== editedId) && overlaps(start, end, s));
}

function sessionEditError(start, end, sessions = [], editedId, now = Date.now()) {
  if (!isTimestamp(start) || !isTimestamp(end)) return 'Choose valid dates and times.';
  if (end <= start) return 'End must be after start.';
  if (end > now) return 'Choose a wake time no later than now.';
  const other = conflict(start, end, sessions, editedId);
  if (!other) return null;
  return other.end === null
    ? 'Overlaps the active session. Choose an earlier end.'
    : 'Overlaps another session. Adjust the start or end.';
}

// The minute picker cannot express a neighbour's exact seconds. Offer a trim
// only if one edge is unambiguous and the resulting draft is valid.
function boundaryAdjustment({ start, end }, sessions, id, now = Date.now()) {
  const other = conflict(start, end, sessions, id);
  if (!other || end <= start) return null;
  if (other.start <= start && other.end !== null && !sessionEditError(other.end, end, sessions, id, now)) {
    return { start: other.end, end };
  }
  if ((other.end ?? Infinity) >= end && !sessionEditError(start, other.start, sessions, id, now)) {
    return { start, end: other.start };
  }
  return null;
}

module.exports = { replaceDatePart, datePickerProps, sessionEditError, boundaryAdjustment };
