import {
  calculateSnoozeTarget,
  isUpcomingActiveSnooze,
  SNOOZE_PRESETS,
} from '../../src/domain/notifications/snooze';

describe('calculateSnoozeTarget', () => {
  const now = new Date('2026-12-20T10:00:00.000Z');

  test('adds exact minutes for minute presets', () => {
    const res15 = calculateSnoozeTarget({ preset: SNOOZE_PRESETS.FIFTEEN_MINUTES, now });
    expect(res15.isValid).toBe(true);
    expect(res15.snoozedUntilUtc).toBe('2026-12-20T10:15:00.000Z');

    const res60 = calculateSnoozeTarget({ preset: SNOOZE_PRESETS.ONE_HOUR, now });
    expect(res60.isValid).toBe(true);
    expect(res60.snoozedUntilUtc).toBe('2026-12-20T11:00:00.000Z');
  });

  test('schedules Tomorrow preset for 9:00 AM local time the next day', () => {
    const localNow = new Date(2026, 11, 20, 14, 30, 0, 0);
    const result = calculateSnoozeTarget({ preset: SNOOZE_PRESETS.TOMORROW, now: localNow });

    expect(result.isValid).toBe(true);
    expect(result.snoozedUntilDate.getFullYear()).toBe(2026);
    expect(result.snoozedUntilDate.getMonth()).toBe(11);
    expect(result.snoozedUntilDate.getDate()).toBe(21);
    expect(result.snoozedUntilDate.getHours()).toBe(9);
    expect(result.snoozedUntilDate.getMinutes()).toBe(0);
  });

  test('accepts a valid future custom date and rejects a past custom date', () => {
    const valid = calculateSnoozeTarget({
      customDate: new Date('2026-12-20T12:00:00.000Z'),
      now,
    });
    expect(valid.isValid).toBe(true);
    expect(valid.snoozedUntilUtc).toBe('2026-12-20T12:00:00.000Z');

    const past = calculateSnoozeTarget({
      customDate: new Date('2026-12-20T09:00:00.000Z'),
      now,
    });
    expect(past.isValid).toBe(false);
    expect(past.error).toMatch(/future/i);
  });

  test('rejects missing or unknown preset', () => {
    const invalid = calculateSnoozeTarget({ preset: 'unknown', now });
    expect(invalid.isValid).toBe(false);
    expect(invalid.error).toBeDefined();
  });
});

describe('isUpcomingActiveSnooze', () => {
  const now = new Date('2026-12-20T10:00:00.000Z');

  test('returns true only for active snoozes scheduled in the future', () => {
    expect(
      isUpcomingActiveSnooze(
        { status: 'active', snoozedUntilUtc: '2026-12-20T10:15:00.000Z' },
        now
      )
    ).toBe(true);

    expect(
      isUpcomingActiveSnooze(
        { status: 'active', snoozedUntilUtc: '2026-12-20T09:45:00.000Z' },
        now
      )
    ).toBe(false);

    expect(
      isUpcomingActiveSnooze(
        { status: 'cancelled', snoozedUntilUtc: '2026-12-20T10:15:00.000Z' },
        now
      )
    ).toBe(false);

    expect(isUpcomingActiveSnooze(null, now)).toBe(false);
  });
});
