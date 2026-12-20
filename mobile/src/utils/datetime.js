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
