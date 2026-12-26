// Owns timestamp, interval and mutation invariants shared by UI and storage.
// No picker, database or React dependencies.
const isTimestamp = ms => Number.isInteger(ms) && Number.isFinite(new Date(ms).getTime());

function overlaps(start, end, other) {
  const until = other.end ?? Infinity;
  return other.start < until && other.start < end && start < until;
}

function timerState(sessions, now) {
  const active = sessions.find(s => s.end === null);
  if (active && now <= active.start) return { active, action: 'wait' };
  // Starting reserves [now, infinity). Stopping only needs [start, now).
  const start = active ? active.start : now;
  const end = active ? now : Infinity;
  const conflict = sessions.some(s => s !== active && overlaps(start, end, s));
  return { active, action: conflict ? 'review' : active ? 'stop' : 'start' };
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

module.exports = { isTimestamp, overlaps, timerState, conflict, sessionEditError };
