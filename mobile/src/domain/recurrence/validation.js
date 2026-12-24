import {
  INTERVAL_UNITS,
  RECURRENCE_FREQUENCIES,
  RECURRENCE_MODES,
  REPEAT_END_CONDITIONS,
} from './constants';

const VALID_MODES = new Set(Object.values(RECURRENCE_MODES));
const VALID_FREQUENCIES = new Set(Object.values(RECURRENCE_FREQUENCIES));
const VALID_UNITS = new Set(Object.values(INTERVAL_UNITS));
const VALID_REPEAT_CONDITIONS = new Set(Object.values(REPEAT_END_CONDITIONS));

function parsePositiveInt(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1) {
    return NaN;
  }
  return num;
}

function formatTimeOfDayFromDate(date) {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

/**
 * Validates and normalizes optional recurrence rule input.
 * Returns { isValid, errors, normalized } where normalized is null when recurrence is disabled.
 */
export function validateRecurrenceInput(recurrence, { dueAtUtc, timezoneId } = {}) {
  if (!recurrence || recurrence.mode === 'none' || !recurrence.mode) {
    return { isValid: true, errors: {}, normalized: null };
  }

  const errors = {};

  if (!dueAtUtc) {
    errors.recurrence = 'A due date and time is required for recurring reminders.';
    return { isValid: false, errors, normalized: null };
  }

  const dueDate = new Date(dueAtUtc);
  if (Number.isNaN(dueDate.getTime())) {
    errors.recurrence = 'Due date must be valid to configure recurrence.';
    return { isValid: false, errors, normalized: null };
  }

  if (!VALID_MODES.has(recurrence.mode)) {
    errors.recurrence = 'Selected recurrence mode is invalid.';
    return { isValid: false, errors, normalized: null };
  }

  const intervalValue = parsePositiveInt(recurrence.intervalValue ?? 1);
  if (Number.isNaN(intervalValue) || intervalValue === null) {
    errors.recurrenceInterval = 'Repeat interval must be a whole number of at least 1.';
  }

  let endDateUtc = null;
  if (recurrence.endDateUtc) {
    const endDate = new Date(recurrence.endDateUtc);
    if (Number.isNaN(endDate.getTime())) {
      errors.recurrenceEnd = 'Recurrence end date is invalid.';
    } else if (endDate.getTime() <= dueDate.getTime()) {
      errors.recurrenceEnd = 'Recurrence end date must be after the first due date.';
    } else {
      endDateUtc = endDate.toISOString();
    }
  }

  let maxOccurrences = null;
  if (
    recurrence.maxOccurrences !== undefined &&
    recurrence.maxOccurrences !== null &&
    recurrence.maxOccurrences !== ''
  ) {
    const parsedMax = parsePositiveInt(recurrence.maxOccurrences);
    if (Number.isNaN(parsedMax)) {
      errors.recurrenceMaxOccurrences =
        'Maximum occurrences must be a whole number of at least 1.';
    } else {
      maxOccurrences = parsedMax;
    }
  }

  if (recurrence.mode === RECURRENCE_MODES.FIXED_SCHEDULE) {
    const frequency = recurrence.frequency ?? RECURRENCE_FREQUENCIES.DAILY;
    if (!VALID_FREQUENCIES.has(frequency) || frequency === RECURRENCE_FREQUENCIES.INTERVAL) {
      errors.recurrence = 'Select daily, weekly, monthly, or yearly for fixed recurrence.';
    }

    let weekdays = [];
    if (frequency === RECURRENCE_FREQUENCIES.WEEKLY) {
      const rawWeekdays = Array.isArray(recurrence.weekdays) ? recurrence.weekdays : [];
      weekdays = Array.from(
        new Set(
          rawWeekdays
            .map((d) => Number(d))
            .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
        )
      ).sort((a, b) => a - b);

      if (weekdays.length === 0) {
        weekdays = [dueDate.getDay()];
      }
    }

    let dayOfMonth = null;
    if (frequency === RECURRENCE_FREQUENCIES.MONTHLY) {
      dayOfMonth =
        recurrence.dayOfMonth !== undefined && recurrence.dayOfMonth !== null
          ? Number(recurrence.dayOfMonth)
          : dueDate.getDate();
      if (!Number.isInteger(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > 31) {
        errors.recurrence = 'Day of month must be between 1 and 31.';
      }
    }

    const timeOfDay =
      typeof recurrence.timeOfDay === 'string' && /^\d{2}:\d{2}$/.test(recurrence.timeOfDay)
        ? recurrence.timeOfDay
        : formatTimeOfDayFromDate(dueDate);

    if (Object.keys(errors).length > 0) {
      return { isValid: false, errors, normalized: null };
    }

    return {
      isValid: true,
      errors: {},
      normalized: {
        mode: RECURRENCE_MODES.FIXED_SCHEDULE,
        frequency,
        intervalValue,
        intervalUnit: null,
        weekdays,
        dayOfMonth,
        timeOfDay,
        timezoneId: timezoneId ?? 'UTC',
        startDateUtc: dueDate.toISOString(),
        endDateUtc,
        maxOccurrences,
      },
    };
  }

  // Completion-based recurrence
  const intervalUnit = recurrence.intervalUnit ?? INTERVAL_UNITS.DAYS;
  if (!VALID_UNITS.has(intervalUnit)) {
    errors.recurrence = 'Select a valid completion-based repeat unit.';
  }

  if (Object.keys(errors).length > 0) {
    return { isValid: false, errors, normalized: null };
  }

  return {
    isValid: true,
    errors: {},
    normalized: {
      mode: RECURRENCE_MODES.COMPLETION_BASED,
      frequency: RECURRENCE_FREQUENCIES.INTERVAL,
      intervalValue,
      intervalUnit,
      weekdays: [],
      dayOfMonth: null,
      timeOfDay: null,
      timezoneId: timezoneId ?? 'UTC',
      startDateUtc: dueDate.toISOString(),
      endDateUtc,
      maxOccurrences,
    },
  };
}

/**
 * Validates and normalizes repeat-until notification configuration.
 */
export function validateRepeatConfigInput(repeatConfig, { dueAtUtc } = {}) {
  const endCondition = repeatConfig?.endCondition ?? REPEAT_END_CONDITIONS.NONE;

  if (!VALID_REPEAT_CONDITIONS.has(endCondition)) {
    return {
      isValid: false,
      errors: { repeatConfig: 'Selected repeat-until option is invalid.' },
      normalized: null,
    };
  }

  if (endCondition === REPEAT_END_CONDITIONS.NONE) {
    return {
      isValid: true,
      errors: {},
      normalized: {
        scheduleType: 'one_time',
        endCondition: REPEAT_END_CONDITIONS.NONE,
        intervalValue: null,
        intervalUnit: null,
        endsAtUtc: null,
        maxOccurrences: null,
      },
    };
  }

  const errors = {};

  if (!dueAtUtc) {
    errors.repeatConfig = 'Set a due date and time to enable repeating notifications.';
    return { isValid: false, errors, normalized: null };
  }

  const intervalValue = parsePositiveInt(repeatConfig?.intervalValue ?? 15);
  if (Number.isNaN(intervalValue) || intervalValue === null) {
    errors.repeatInterval = 'Repeat interval must be a whole number of at least 1.';
  }

  const intervalUnit = repeatConfig?.intervalUnit ?? INTERVAL_UNITS.MINUTES;
  if (intervalUnit !== INTERVAL_UNITS.MINUTES && intervalUnit !== INTERVAL_UNITS.HOURS) {
    errors.repeatInterval = 'Repeat interval unit must be minutes or hours.';
  }

  let endsAtUtc = null;
  if (endCondition === REPEAT_END_CONDITIONS.END_DATE) {
    const parsedEnd = repeatConfig?.endsAtUtc ? new Date(repeatConfig.endsAtUtc) : null;
    if (!parsedEnd || Number.isNaN(parsedEnd.getTime())) {
      errors.repeatEnd = 'Choose a valid repeat end date/time.';
    } else if (parsedEnd.getTime() <= new Date(dueAtUtc).getTime()) {
      errors.repeatEnd = 'Repeat end time must be after the due time.';
    } else {
      endsAtUtc = parsedEnd.toISOString();
    }
  }

  let maxOccurrences = null;
  if (endCondition === REPEAT_END_CONDITIONS.MAX_COUNT) {
    const parsedMax = parsePositiveInt(repeatConfig?.maxOccurrences ?? 3);
    if (Number.isNaN(parsedMax) || parsedMax === null) {
      errors.repeatMaxCount = 'Maximum repeat count must be a whole number of at least 1.';
    } else {
      maxOccurrences = parsedMax;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { isValid: false, errors, normalized: null };
  }

  return {
    isValid: true,
    errors: {},
    normalized: {
      scheduleType: 'interval',
      endCondition,
      intervalValue,
      intervalUnit,
      endsAtUtc,
      maxOccurrences,
    },
  };
}
