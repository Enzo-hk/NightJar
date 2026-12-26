const elapsed = (start, end) => Math.max(0, end - start);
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

// Only the stopwatch needs second-by-second updates. A new local day or a
// previously misdated session can change the chart or the available action.
function nextHistoryChange(sessions, now) {
  let next = new Date(now).setHours(24, 0, 0, 0);
  for (const { start, end } of sessions) {
    if (start >= now) next = Math.min(next, start + 1);
    if (end !== null && end > now) next = Math.min(next, end);
  }
  return next;
}

const duration = ms => `${Math.floor(ms / 3600000)}h ${Math.floor(ms / 60000) % 60}m`;

function format(ms) {
  const seconds = Math.floor(ms / 1000);
  return [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60
  ].map(n => String(n).padStart(2, '0')).join(':');
}

function dayKey(date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-');
}

const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const weekday = date => weekdays[date.getDay()];

function sessionWeekday({ start, end }) {
  // Across one midnight, the midpoint falls on the day with more elapsed
  // sleep. An exact tie lands at midnight on the wake-up day.
  const midpoint = start + Math.floor((end - start) / 2);
  return weekday(new Date(midpoint));
}

// Sort once per history snapshot. Credit overlapping time once, including
// across week boundaries, before looking up the visible and adjacent weeks.
function dailyTotals(sessions, through = Infinity) {
  const totals = new Map();
  const completed = sessions.filter(s => s.end !== null && s.end > s.start && s.end <= through)
    .sort((a, b) => a.start - b.start || a.end - b.end);
  let coveredUntil = -Infinity;
  for (const { start, end } of completed) {
    const key = dayKey(new Date(end));
    const day = totals.get(key) ?? { ms: 0, count: 0 };
    day.ms += elapsed(Math.max(start, coveredUntil), end);
    day.count++;
    totals.set(key, day);
    coveredUntil = Math.max(coveredUntil, end);
  }
  return totals;
}

function weekFromTotals(totals, now, offset) {
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7 + offset * 7);
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(monday);
    date.setDate(date.getDate() + i);
    return { date, ms: 0, count: 0, ...totals.get(dayKey(date)) };
  });
}

function week(sessions, now = new Date(), offset = 0) {
  return weekFromTotals(dailyTotals(sessions), now, offset);
}

function weekChartScale(days) {
  const peak = Math.max(0, ...days.map(day => day.ms)) / 3600000;
  const max = peak ? Math.ceil(peak / 2) * 2 : 12;
  // Use the most evenly spaced whole-hour intervals that fit, up to five.
  // Rounding to an even ceiling guarantees at least two intervals.
  const intervals = [5, 4, 3, 2].find(count => max % count === 0);
  const step = max / intervals;
  const ticks = Array.from({ length: intervals + 1 }, (_, i) => i * step);
  return { max, ticks };
}

function toggleDaySelection(selectedDate, date) {
  return selectedDate === date ? null : date;
}

function weekSummary(days, selectedDate) {
  const total = days.reduce((sum, day) => sum + day.ms, 0);
  const count = days.filter(day => day.ms > 0).length;
  const selected = days.find(day => +day.date === selectedDate) || null;
  const ms = selected
    ? (selected.count ? selected.ms : null)
    : (count ? total / count : null);

  return { total, selected, ms };
}

module.exports = {
  isTimestamp,
  overlaps,
  timerState,
  nextHistoryChange,
  elapsed,
  format,
  duration,
  dailyTotals,
  weekFromTotals,
  weekday,
  sessionWeekday,
  week,
  toggleDaySelection,
  weekSummary,
  weekChartScale
};
