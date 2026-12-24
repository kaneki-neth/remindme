export const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Formats a local Date into YYYY-MM-DD key.
 */
export function toLocalDateKey(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) {
    return null;
  }
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Returns a 35- or 42-cell array representing the calendar month grid
 * (Sunday-first), including leading/trailing days from adjacent months.
 */
export function buildMonthGrid(year, monthIndex) {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const startDayOfWeek = firstOfMonth.getDay(); // 0 = Sun
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = startDayOfWeek + daysInMonth > 35 ? 42 : 35;

  const cells = [];
  for (let i = 0; i < totalCells; i += 1) {
    const dayOffset = i - startDayOfWeek;
    const cellDate = new Date(year, monthIndex, 1 + dayOffset);
    cells.push({
      date: cellDate,
      dateKey: toLocalDateKey(cellDate),
      dayNumber: cellDate.getDate(),
      inCurrentMonth: cellDate.getMonth() === monthIndex,
    });
  }
  return cells;
}

/**
 * Groups reminders by local YYYY-MM-DD key based on `dueAtUtc`.
 */
export function groupRemindersByLocalDate(reminders, { now = new Date() } = {}) {
  const byDate = {};
  const nowMs = now.getTime();

  for (const reminder of reminders) {
    if (!reminder.dueAtUtc) {
      continue;
    }
    const key = toLocalDateKey(reminder.dueAtUtc);
    if (!key) {
      continue;
    }
    if (!byDate[key]) {
      byDate[key] = { items: [], hasOverdue: false };
    }
    byDate[key].items.push(reminder);
    if (
      reminder.status === 'active' &&
      new Date(reminder.dueAtUtc).getTime() < nowMs
    ) {
      byDate[key].hasOverdue = true;
    }
  }

  for (const key of Object.keys(byDate)) {
    byDate[key].items.sort(
      (a, b) => new Date(a.dueAtUtc).getTime() - new Date(b.dueAtUtc).getTime()
    );
  }

  return byDate;
}

export function formatMonthTitle(year, monthIndex) {
  const d = new Date(year, monthIndex, 1);
  try {
    return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  } catch {
    return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  }
}
