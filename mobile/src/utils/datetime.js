/**
 * Returns the device's current IANA timezone identifier, falling back to 'UTC'.
 */
export function getDeviceTimezoneId() {
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return resolved && typeof resolved === 'string' ? resolved : 'UTC';
  } catch {
    return 'UTC';
  }
}

/**
 * Converts a Date or ISO date string to a canonical UTC ISO-8601 string.
 * Returns null when value is null, undefined, or empty string.
 * Returns undefined when value is invalid.
 */
export function toUtcIsoString(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return undefined;
  }

  return date.toISOString();
}

/**
 * Formats a UTC ISO timestamp for readable display in the device's local timezone.
 */
export function formatDueDateTime(isoUtcString) {
  if (!isoUtcString) {
    return 'No due date';
  }

  const date = new Date(isoUtcString);
  if (Number.isNaN(date.getTime())) {
    return 'Invalid date';
  }

  try {
    return date.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return date.toISOString();
  }
}

export function formatTimeOnly(isoUtcString, { hour12 = true } = {}) {
  if (!isoUtcString) {
    return '';
  }
  const date = new Date(isoUtcString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  try {
    return date.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      hour12,
    });
  } catch {
    return date.toISOString().slice(11, 16);
  }
}

export function formatShortDate(isoUtcString) {
  if (!isoUtcString) {
    return '';
  }
  const date = new Date(isoUtcString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  try {
    return date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function formatHeaderDate(date = new Date()) {
  try {
    return date.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return date.toDateString();
  }
}

export function getTimeOfDayGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) {
    return 'Good morning';
  }
  if (hour < 18) {
    return 'Good afternoon';
  }
  return 'Good evening';
}

export function isSameLocalDay(a, b) {
  const dateA = a instanceof Date ? a : new Date(a);
  const dateB = b instanceof Date ? b : new Date(b);
  if (Number.isNaN(dateA.getTime()) || Number.isNaN(dateB.getTime())) {
    return false;
  }
  return (
    dateA.getFullYear() === dateB.getFullYear() &&
    dateA.getMonth() === dateB.getMonth() &&
    dateA.getDate() === dateB.getDate()
  );
}

export function formatRelativeDueLabel(isoUtcString, now = new Date()) {
  if (!isoUtcString) {
    return 'No due date';
  }
  const date = new Date(isoUtcString);
  if (Number.isNaN(date.getTime())) {
    return 'Invalid date';
  }
  const timeStr = formatTimeOnly(isoUtcString);
  if (isSameLocalDay(date, now)) {
    return `Today at ${timeStr}`;
  }
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  if (isSameLocalDay(date, tomorrow)) {
    return `Tomorrow at ${timeStr}`;
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameLocalDay(date, yesterday)) {
    return `Yesterday at ${timeStr}`;
  }
  if (date.getFullYear() !== now.getFullYear()) {
    return formatDueDateTime(isoUtcString);
  }
  return `${formatShortDate(isoUtcString)}, ${timeStr}`;
}

const ISO_UTC_TIMESTAMP_REGEX =
  /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z/g;

/**
 * Replaces any raw ISO-8601 UTC timestamps embedded in text (such as
 * notification event log details) with readable local date/time strings.
 */
export function formatIsoTimestampsInText(text, now = new Date()) {
  if (!text || typeof text !== 'string') {
    return text ?? '';
  }
  return text.replace(ISO_UTC_TIMESTAMP_REGEX, (match) => {
    const parsed = new Date(match);
    if (Number.isNaN(parsed.getTime())) {
      return match;
    }
    return formatRelativeDueLabel(match, now);
  });
}

/**
 * Formats an event timestamp cleanly in local time:
 * - Same day: "2:00 AM"
 * - Yesterday: "Yesterday, 2:00 AM"
 * - Same year: "Dec 24, 2:00 AM"
 * - Different year: "Dec 24, 2025, 2:00 AM"
 */
export function formatEventTimestamp(isoUtcString, now = new Date()) {
  if (!isoUtcString) {
    return '';
  }
  const date = new Date(isoUtcString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const timeStr = formatTimeOnly(isoUtcString);
  if (isSameLocalDay(date, now)) {
    return timeStr;
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameLocalDay(date, yesterday)) {
    return `Yesterday, ${timeStr}`;
  }
  if (date.getFullYear() !== now.getFullYear()) {
    return formatDueDateTime(isoUtcString);
  }
  return `${formatShortDate(isoUtcString)}, ${timeStr}`;
}
