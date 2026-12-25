function replaceDatePart(timestamp, picked, part) {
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

function sessionEditError(start, end, sessions = [], editedId) {
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 'Choose valid dates and times.';
  if (end <= start) return 'End must be after start.';
  for (const other of sessions) {
    if (editedId !== undefined && other.id === editedId) continue;
    if (other.start >= end) continue;
    if (other.end === null) return 'Overlaps the active session. Choose an earlier end.';
    if (other.end > start && other.end > other.start) {
      return 'Overlaps another session. Adjust the start or end.';
    }
  }
  return null;
}

module.exports = { replaceDatePart, sessionEditError };
