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

function sessionWeekday({ start, end }) {
  // Across one midnight, the midpoint falls on the day with more elapsed
  // sleep. An exact tie lands at midnight on the wake-up day.
  const midpoint = start + Math.floor((end - start) / 2);
  return new Date(midpoint).toLocaleDateString('en', { weekday: 'long' });
}

function week(sessions, now = new Date(), offset = 0) {
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7 + offset * 7);
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(monday);
    date.setDate(date.getDate() + i);
    return { date, ms: 0, count: 0 };
  });
  const byDate = new Map(days.map(day => [dayKey(day.date), day]));
  // Count shared time once, even when an earlier recording ended last week.
  const completed = sessions.filter(s => s.end !== null && s.end > s.start)
    .sort((a, b) => a.start - b.start || a.end - b.end);
  let coveredUntil = -Infinity;
  for (const { start, end } of completed) {
    const day = byDate.get(dayKey(new Date(end)));
    if (day) {
      day.ms += elapsed(Math.max(start, coveredUntil), end);
      day.count++;
    }
    coveredUntil = Math.max(coveredUntil, end);
  }
  return days;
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
  elapsed,
  format,
  sessionWeekday,
  week,
  toggleDaySelection,
  weekSummary,
  weekChartScale
};
