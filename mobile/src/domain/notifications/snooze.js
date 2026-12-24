export const SNOOZE_PRESETS = {
  FIVE_MINUTES: '5m',
  TEN_MINUTES: '10m',
  FIFTEEN_MINUTES: '15m',
  THIRTY_MINUTES: '30m',
  ONE_HOUR: '1h',
  TOMORROW: 'tomorrow',
};

export const SNOOZE_PRESET_OPTIONS = [
  { key: SNOOZE_PRESETS.FIVE_MINUTES, label: '5 min', minutes: 5 },
  { key: SNOOZE_PRESETS.TEN_MINUTES, label: '10 min', minutes: 10 },
  { key: SNOOZE_PRESETS.FIFTEEN_MINUTES, label: '15 min', minutes: 15 },
  { key: SNOOZE_PRESETS.THIRTY_MINUTES, label: '30 min', minutes: 30 },
  { key: SNOOZE_PRESETS.ONE_HOUR, label: '1 hour', minutes: 60 },
  { key: SNOOZE_PRESETS.TOMORROW, label: 'Tomorrow 9:00 AM', minutes: null },
];

const MINUTES_BY_PRESET = {
  [SNOOZE_PRESETS.FIVE_MINUTES]: 5,
  [SNOOZE_PRESETS.TEN_MINUTES]: 10,
  [SNOOZE_PRESETS.FIFTEEN_MINUTES]: 15,
  [SNOOZE_PRESETS.THIRTY_MINUTES]: 30,
  [SNOOZE_PRESETS.ONE_HOUR]: 60,
};

/**
 * Calculates and validates the target snooze timestamp.
 * Does not mutate any reminder due date or recurrence rule.
 */
export function calculateSnoozeTarget({ preset, customDate, now = new Date() } = {}) {
  const baseNow = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(baseNow.getTime())) {
    return { isValid: false, error: 'Current time is invalid.', snoozedUntilDate: null, snoozedUntilUtc: null };
  }

  let targetDate = null;

  if (customDate !== undefined && customDate !== null) {
    targetDate = customDate instanceof Date ? new Date(customDate.getTime()) : new Date(customDate);
  } else if (preset === SNOOZE_PRESETS.TOMORROW) {
    targetDate = new Date(
      baseNow.getFullYear(),
      baseNow.getMonth(),
      baseNow.getDate() + 1,
      9,
      0,
      0,
      0
    );
  } else if (preset && MINUTES_BY_PRESET[preset]) {
    targetDate = new Date(baseNow.getTime() + MINUTES_BY_PRESET[preset] * 60 * 1000);
  } else {
    return {
      isValid: false,
      error: 'Select a valid snooze preset or custom date/time.',
      snoozedUntilDate: null,
      snoozedUntilUtc: null,
    };
  }

  if (Number.isNaN(targetDate.getTime())) {
    return {
      isValid: false,
      error: 'Snooze date/time is invalid.',
      snoozedUntilDate: null,
      snoozedUntilUtc: null,
    };
  }

  if (targetDate.getTime() <= baseNow.getTime()) {
    return {
      isValid: false,
      error: 'Snooze time must be in the future.',
      snoozedUntilDate: null,
      snoozedUntilUtc: null,
    };
  }

  return {
    isValid: true,
    error: null,
    snoozedUntilDate: targetDate,
    snoozedUntilUtc: targetDate.toISOString(),
  };
}

/**
 * Returns true when a snooze record is active and scheduled to fire in the future.
 */
export function isUpcomingActiveSnooze(snooze, now = new Date()) {
  if (!snooze || snooze.status !== 'active' || !snooze.snoozedUntilUtc) {
    return false;
  }
  const targetMs = new Date(snooze.snoozedUntilUtc).getTime();
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  return !Number.isNaN(targetMs) && !Number.isNaN(nowMs) && targetMs > nowMs;
}
