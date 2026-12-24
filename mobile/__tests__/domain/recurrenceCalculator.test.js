import {
  addMonthsClamped,
  calculateNextCompletionOccurrence,
  calculateNextFixedOccurrence,
  formatRecurrenceSummary,
} from '../../src/domain/recurrence/calculator';
import {
  INTERVAL_UNITS,
  RECURRENCE_FREQUENCIES,
  RECURRENCE_MODES,
} from '../../src/domain/recurrence/constants';
import {
  validateRecurrenceInput,
  validateRepeatConfigInput,
} from '../../src/domain/recurrence/validation';

describe('recurrence calculator', () => {
  test('daily fixed recurrence advances by interval and skips missed slots', () => {
    const start = new Date(2026, 0, 1, 8, 0, 0, 0);
    const rule = {
      mode: RECURRENCE_MODES.FIXED_SCHEDULE,
      frequency: RECURRENCE_FREQUENCIES.DAILY,
      intervalValue: 2,
      timeOfDay: '08:00',
      startDateUtc: start.toISOString(),
    };

    // Missed Jan 3 and Jan 5 -> after Jan 6 10:00, next valid slot is Jan 7 08:00
    const next = calculateNextFixedOccurrence(rule, {
      afterDate: new Date(2026, 0, 6, 10, 0, 0, 0),
    });

    expect(next).not.toBeNull();
    expect(next.getFullYear()).toBe(2026);
    expect(next.getMonth()).toBe(0);
    expect(next.getDate()).toBe(7);
    expect(next.getHours()).toBe(8);
    expect(next.getMinutes()).toBe(0);
  });

  test('weekly fixed recurrence picks the next matching weekday', () => {
    // 2026-01-05 is Monday (1)
    const start = new Date(2026, 0, 5, 9, 30, 0, 0);
    const rule = {
      mode: RECURRENCE_MODES.FIXED_SCHEDULE,
      frequency: RECURRENCE_FREQUENCIES.WEEKLY,
      intervalValue: 1,
      weekdays: [1, 3, 5], // Mon, Wed, Fri
      timeOfDay: '09:30',
      startDateUtc: start.toISOString(),
    };

    const next = calculateNextFixedOccurrence(rule, {
      afterDate: new Date(2026, 0, 5, 9, 30, 0, 0),
    });

    expect(next).not.toBeNull();
    expect(next.getDay()).toBe(3); // Wednesday Jan 7
    expect(next.getDate()).toBe(7);
    expect(next.getHours()).toBe(9);
    expect(next.getMinutes()).toBe(30);
  });

  test('monthly fixed recurrence clamps 31st to Feb 28/29 and restores 31st in March', () => {
    const jan31 = new Date(2026, 0, 31, 10, 0, 0, 0);
    const feb = addMonthsClamped(jan31, 1, 31);
    const mar = addMonthsClamped(jan31, 2, 31);

    expect(feb.getMonth()).toBe(1);
    expect(feb.getDate()).toBe(28);
    expect(mar.getMonth()).toBe(2);
    expect(mar.getDate()).toBe(31);

    const rule = {
      mode: RECURRENCE_MODES.FIXED_SCHEDULE,
      frequency: RECURRENCE_FREQUENCIES.MONTHLY,
      intervalValue: 1,
      dayOfMonth: 31,
      timeOfDay: '10:00',
      startDateUtc: jan31.toISOString(),
    };

    const nextInFeb = calculateNextFixedOccurrence(rule, { afterDate: jan31 });
    expect(nextInFeb.getMonth()).toBe(1);
    expect(nextInFeb.getDate()).toBe(28);

    const nextInMar = calculateNextFixedOccurrence(rule, { afterDate: nextInFeb });
    expect(nextInMar.getMonth()).toBe(2);
    expect(nextInMar.getDate()).toBe(31);
  });

  test('fixed recurrence stops when endDateUtc or maxOccurrences is reached', () => {
    const start = new Date(2026, 0, 1, 8, 0, 0, 0);
    const maxRule = {
      mode: RECURRENCE_MODES.FIXED_SCHEDULE,
      frequency: RECURRENCE_FREQUENCIES.DAILY,
      intervalValue: 1,
      timeOfDay: '08:00',
      startDateUtc: start.toISOString(),
      maxOccurrences: 3,
    };

    expect(
      calculateNextFixedOccurrence(maxRule, {
        afterDate: start,
        completedOccurrenceCount: 3,
      })
    ).toBeNull();

    const endRule = {
      ...maxRule,
      maxOccurrences: null,
      endDateUtc: new Date(2026, 0, 1, 23, 59, 0, 0).toISOString(),
    };
    expect(
      calculateNextFixedOccurrence(endRule, {
        afterDate: start,
        completedOccurrenceCount: 1,
      })
    ).toBeNull();
  });

  test('completion-based recurrence computes next occurrence strictly from completedAt', () => {
    const rule = {
      mode: RECURRENCE_MODES.COMPLETION_BASED,
      frequency: RECURRENCE_FREQUENCIES.INTERVAL,
      intervalValue: 7,
      intervalUnit: INTERVAL_UNITS.DAYS,
      startDateUtc: '2026-01-01T08:00:00.000Z',
    };

    const completedAt = new Date('2026-01-04T14:15:00.000Z');
    const next = calculateNextCompletionOccurrence(rule, {
      completedAt,
      completedOccurrenceCount: 1,
    });

    expect(next.toISOString()).toBe('2026-01-11T14:15:00.000Z');
  });

  test('validation rejects recurrence without due date and validates repeat config', () => {
    const recResult = validateRecurrenceInput(
      { mode: RECURRENCE_MODES.FIXED_SCHEDULE, frequency: RECURRENCE_FREQUENCIES.DAILY },
      { dueAtUtc: null }
    );
    expect(recResult.isValid).toBe(false);
    expect(recResult.errors.recurrence).toBeDefined();

    const repResult = validateRepeatConfigInput(
      { endCondition: 'acknowledged', intervalValue: 20, intervalUnit: 'minutes' },
      { dueAtUtc: '2026-12-25T08:00:00.000Z' }
    );
    expect(repResult.isValid).toBe(true);
    expect(repResult.normalized.scheduleType).toBe('interval');
    expect(repResult.normalized.endCondition).toBe('acknowledged');
  });

  test('formatRecurrenceSummary produces readable descriptions', () => {
    expect(
      formatRecurrenceSummary({
        mode: RECURRENCE_MODES.COMPLETION_BASED,
        intervalValue: 7,
        intervalUnit: INTERVAL_UNITS.DAYS,
      })
    ).toBe('Every 7 days after completion');

    expect(
      formatRecurrenceSummary({
        mode: RECURRENCE_MODES.FIXED_SCHEDULE,
        frequency: RECURRENCE_FREQUENCIES.WEEKLY,
        intervalValue: 1,
        weekdays: [1, 3, 5],
        timeOfDay: '08:00',
      })
    ).toBe('Every week on Mon, Wed, Fri at 08:00');
  });
});
