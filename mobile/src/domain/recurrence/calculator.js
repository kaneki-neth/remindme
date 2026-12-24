import {
  INTERVAL_UNITS,
  RECURRENCE_FREQUENCIES,
  RECURRENCE_MODES,
  WEEKDAY_OPTIONS,
} from './constants';

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;
const MS_PER_DAY = 24 * MS_PER_HOUR;

function daysInMonth(year, monthIndex) {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function parseTimeOfDay(timeOfDay, fallbackDate) {
  if (typeof timeOfDay === 'string' && /^\d{2}:\d{2}$/.test(timeOfDay)) {
    const [h, m] = timeOfDay.split(':').map(Number);
    return { hours: h, minutes: m };
  }
  return {
    hours: fallbackDate.getHours(),
    minutes: fallbackDate.getMinutes(),
  };
}

function withLocalTime(year, monthIndex, day, hours, minutes) {
  return new Date(year, monthIndex, day, hours, minutes, 0, 0);
}

/**
 * Adds months while clamping to the last valid day of shorter months
 * (e.g., Jan 31 + 1 month -> Feb 28/29).
 */
export function addMonthsClamped(date, monthsToAdd, preferredDayOfMonth = date.getDate()) {
  const totalMonths = date.getFullYear() * 12 + date.getMonth() + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  const maxDay = daysInMonth(targetYear, targetMonth);
  const clampedDay = Math.min(preferredDayOfMonth, maxDay);

  return new Date(
    targetYear,
    targetMonth,
    clampedDay,
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
    date.getMilliseconds()
  );
}

function exceedsEndConditions(candidateDate, rule, completedOccurrenceCount) {
  if (
    typeof rule.maxOccurrences === 'number' &&
    rule.maxOccurrences > 0 &&
    completedOccurrenceCount >= rule.maxOccurrences
  ) {
    return true;
  }

  if (rule.endDateUtc) {
    const endDate = new Date(rule.endDateUtc);
    if (!Number.isNaN(endDate.getTime()) && candidateDate.getTime() > endDate.getTime()) {
      return true;
    }
  }

  return false;
}

/**
 * Calculates the next occurrence for a fixed-schedule recurrence rule strictly
 * after `afterDate`. Missed intermediate slots are skipped to the next future
 * valid occurrence. Returns null if the rule's end condition has been reached.
 */
export function calculateNextFixedOccurrence(
  rule,
  { afterDate = new Date(), completedOccurrenceCount = 0 } = {}
) {
  if (!rule || rule.mode !== RECURRENCE_MODES.FIXED_SCHEDULE) {
    return null;
  }

  if (
    typeof rule.maxOccurrences === 'number' &&
    rule.maxOccurrences > 0 &&
    completedOccurrenceCount >= rule.maxOccurrences
  ) {
    return null;
  }

  const anchor = new Date(rule.startDateUtc);
  if (Number.isNaN(anchor.getTime()) || Number.isNaN(afterDate.getTime())) {
    return null;
  }

  const interval = Math.max(1, Number(rule.intervalValue) || 1);
  const { hours, minutes } = parseTimeOfDay(rule.timeOfDay, anchor);
  const afterMs = afterDate.getTime();

  let candidate = null;

  if (rule.frequency === RECURRENCE_FREQUENCIES.DAILY) {
    candidate = withLocalTime(
      anchor.getFullYear(),
      anchor.getMonth(),
      anchor.getDate(),
      hours,
      minutes
    );

    if (candidate.getTime() <= afterMs) {
      const diffDays = Math.floor((afterMs - candidate.getTime()) / MS_PER_DAY);
      const steps = Math.floor(diffDays / interval) + 1;
      candidate = withLocalTime(
        anchor.getFullYear(),
        anchor.getMonth(),
        anchor.getDate() + steps * interval,
        hours,
        minutes
      );
      while (candidate.getTime() <= afterMs) {
        candidate = withLocalTime(
          candidate.getFullYear(),
          candidate.getMonth(),
          candidate.getDate() + interval,
          hours,
          minutes
        );
      }
    }
  } else if (rule.frequency === RECURRENCE_FREQUENCIES.WEEKLY) {
    const weekdays =
      Array.isArray(rule.weekdays) && rule.weekdays.length > 0
        ? Array.from(new Set(rule.weekdays)).sort((a, b) => a - b)
        : [anchor.getDay()];

    // Anchor Sunday of the start week at local midnight
    const anchorWeekStart = new Date(
      anchor.getFullYear(),
      anchor.getMonth(),
      anchor.getDate() - anchor.getDay(),
      0,
      0,
      0,
      0
    );

    const diffDaysFromWeekStart = Math.max(
      0,
      Math.floor((afterMs - anchorWeekStart.getTime()) / MS_PER_DAY)
    );
    const startWeekBlock = Math.floor(diffDaysFromWeekStart / (7 * interval));

    // Search up to 3 blocks (always finds a valid weekday)
    for (let blockOffset = 0; blockOffset <= 2 && !candidate; blockOffset += 1) {
      const weekStartDayOffset = (startWeekBlock + blockOffset) * 7 * interval;
      for (const wd of weekdays) {
        const testDate = withLocalTime(
          anchorWeekStart.getFullYear(),
          anchorWeekStart.getMonth(),
          anchorWeekStart.getDate() + weekStartDayOffset + wd,
          hours,
          minutes
        );
        if (testDate.getTime() > afterMs && testDate.getTime() >= anchor.getTime()) {
          candidate = testDate;
          break;
        }
      }
    }
  } else if (rule.frequency === RECURRENCE_FREQUENCIES.MONTHLY) {
    const preferredDay = rule.dayOfMonth ?? anchor.getDate();
    const baseAnchor = withLocalTime(
      anchor.getFullYear(),
      anchor.getMonth(),
      Math.min(preferredDay, daysInMonth(anchor.getFullYear(), anchor.getMonth())),
      hours,
      minutes
    );

    let step = 0;
    if (baseAnchor.getTime() <= afterMs) {
      const approxMonths =
        (afterDate.getFullYear() - anchor.getFullYear()) * 12 +
        (afterDate.getMonth() - anchor.getMonth());
      step = Math.max(0, Math.floor(approxMonths / interval));
    }

    for (let guard = 0; guard < 24; guard += 1) {
      const testDate = addMonthsClamped(baseAnchor, (step + guard) * interval, preferredDay);
      if (testDate.getTime() > afterMs) {
        candidate = testDate;
        break;
      }
    }
  } else if (rule.frequency === RECURRENCE_FREQUENCIES.YEARLY) {
    const preferredMonth = anchor.getMonth();
    const preferredDay = anchor.getDate();
    let yearStep = 0;

    if (anchor.getTime() <= afterMs) {
      const diffYears = Math.max(0, afterDate.getFullYear() - anchor.getFullYear());
      yearStep = Math.floor(diffYears / interval);
    }

    for (let guard = 0; guard < 10; guard += 1) {
      const targetYear = anchor.getFullYear() + (yearStep + guard) * interval;
      const clampedDay = Math.min(preferredDay, daysInMonth(targetYear, preferredMonth));
      const testDate = withLocalTime(targetYear, preferredMonth, clampedDay, hours, minutes);
      if (testDate.getTime() > afterMs) {
        candidate = testDate;
        break;
      }
    }
  }

  if (!candidate || exceedsEndConditions(candidate, rule, completedOccurrenceCount)) {
    return null;
  }

  return candidate;
}

/**
 * Calculates the next occurrence for a completion-based recurrence rule
 * strictly from `completedAt + intervalValue * intervalUnit`.
 * Returns null if the rule's end condition has been reached.
 */
export function calculateNextCompletionOccurrence(
  rule,
  { completedAt, completedOccurrenceCount = 0 } = {}
) {
  if (!rule || rule.mode !== RECURRENCE_MODES.COMPLETION_BASED || !completedAt) {
    return null;
  }

  if (
    typeof rule.maxOccurrences === 'number' &&
    rule.maxOccurrences > 0 &&
    completedOccurrenceCount >= rule.maxOccurrences
  ) {
    return null;
  }

  const base = completedAt instanceof Date ? completedAt : new Date(completedAt);
  if (Number.isNaN(base.getTime())) {
    return null;
  }

  const interval = Math.max(1, Number(rule.intervalValue) || 1);
  let nextDate = null;

  switch (rule.intervalUnit) {
    case INTERVAL_UNITS.MINUTES:
      nextDate = new Date(base.getTime() + interval * MS_PER_MINUTE);
      break;
    case INTERVAL_UNITS.HOURS:
      nextDate = new Date(base.getTime() + interval * MS_PER_HOUR);
      break;
    case INTERVAL_UNITS.DAYS:
      nextDate = new Date(base.getTime() + interval * MS_PER_DAY);
      break;
    case INTERVAL_UNITS.WEEKS:
      nextDate = new Date(base.getTime() + interval * 7 * MS_PER_DAY);
      break;
    case INTERVAL_UNITS.MONTHS:
      nextDate = addMonthsClamped(base, interval, base.getDate());
      break;
    default:
      return null;
  }

  if (exceedsEndConditions(nextDate, rule, completedOccurrenceCount)) {
    return null;
  }

  return nextDate;
}

/**
 * Computes the next occurrence for either recurrence mode after completing
 * the current occurrence.
 */
export function calculateNextOccurrenceAfterCompletion(
  rule,
  { completedAt = new Date(), completedOccurrenceCount = 1 } = {}
) {
  if (!rule) {
    return null;
  }

  if (rule.mode === RECURRENCE_MODES.COMPLETION_BASED) {
    return calculateNextCompletionOccurrence(rule, {
      completedAt,
      completedOccurrenceCount,
    });
  }

  return calculateNextFixedOccurrence(rule, {
    afterDate: completedAt,
    completedOccurrenceCount,
  });
}

export function formatRecurrenceSummary(rule) {
  if (!rule) {
    return 'Does not repeat';
  }

  const interval = rule.intervalValue ?? 1;

  if (rule.mode === RECURRENCE_MODES.COMPLETION_BASED) {
    const unit = rule.intervalUnit ?? INTERVAL_UNITS.DAYS;
    const singularUnit = interval === 1 ? unit.replace(/s$/, '') : unit;
    return `Every ${interval} ${singularUnit} after completion`;
  }

  const timeSuffix = rule.timeOfDay ? ` at ${rule.timeOfDay}` : '';

  switch (rule.frequency) {
    case RECURRENCE_FREQUENCIES.DAILY:
      return interval === 1
        ? `Every day${timeSuffix}`
        : `Every ${interval} days${timeSuffix}`;
    case RECURRENCE_FREQUENCIES.WEEKLY: {
      const names = (rule.weekdays ?? [])
        .map((wd) => WEEKDAY_OPTIONS.find((o) => o.value === wd)?.shortLabel)
        .filter(Boolean);
      const dayText = names.length > 0 ? ` on ${names.join(', ')}` : '';
      return interval === 1
        ? `Every week${dayText}${timeSuffix}`
        : `Every ${interval} weeks${dayText}${timeSuffix}`;
    }
    case RECURRENCE_FREQUENCIES.MONTHLY: {
      const dayText = rule.dayOfMonth ? ` on day ${rule.dayOfMonth}` : '';
      return interval === 1
        ? `Every month${dayText}${timeSuffix}`
        : `Every ${interval} months${dayText}${timeSuffix}`;
    }
    case RECURRENCE_FREQUENCIES.YEARLY:
      return interval === 1
        ? `Every year${timeSuffix}`
        : `Every ${interval} years${timeSuffix}`;
    default:
      return 'Recurring';
  }
}
