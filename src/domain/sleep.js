const elapsed = (start, end) => Math.max(0, end - start);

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

function week(sessions, now = new Date(), offset = 0) {
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7 + offset * 7);
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(monday);
    date.setDate(date.getDate() + i);
    const rows = sessions.filter(
      s => s.end !== null && dayKey(new Date(s.end)) === dayKey(date)
    );
    return {
      date,
      ms: rows.reduce((sum, s) => sum + elapsed(s.start, s.end), 0),
      count: rows.length
    };
  });
}

function weekChartScale(days) {
  const max = Math.max(12, ...days.map(day => Math.ceil(day.ms / 7200000) * 2));
  const ticks = Array.from({ length: max / 2 + 1 }, (_, i) => i * 2);
  return { max, ticks };
}

function toggleDaySelection(selectedDate, date) {
  return selectedDate === date ? null : date;
}

function weekSummary(days, selectedDate) {
  const total = days.reduce((sum, day) => sum + day.ms, 0);
  const count = days.filter(day => day.count).length;
  const selected = days.find(day => +day.date === selectedDate) || null;
  const ms = selected
    ? (selected.count ? selected.ms : null)
    : (count ? total / count : null);

  return { total, selected, ms };
}

module.exports = {
  elapsed,
  format,
  week,
  toggleDaySelection,
  weekSummary,
  weekChartScale
};
