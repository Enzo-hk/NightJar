const { isTimestamp, overlaps, timerState } = require('./sessionRules');

const elapsed = (start, end) => Math.max(0, end - start);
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

// Keep future-dated completed sessions reachable for repair in the current
// week, while the chart itself only counts history through the current time.
function sessionsForWeek(sessions, days, offset) {
  const from = +days[0].date;
  const last = days[6].date;
  const until = offset === 0 ? Infinity : new Date(last).setDate(last.getDate() + 1);
  return sessions.filter(row => row.end !== null && row.end >= from && row.end < until);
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
  sessionsForWeek,
  weekday,
  sessionWeekday,
  week,
  toggleDaySelection,
  weekSummary,
  weekChartScale
};
