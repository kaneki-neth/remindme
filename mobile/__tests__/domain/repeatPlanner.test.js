import {
  formatRepeatSummary,
  planNotificationsForReminder,
} from '../../src/domain/notifications/repeatPlanner';
import { INTERVAL_UNITS, REPEAT_END_CONDITIONS } from '../../src/domain/recurrence/constants';
import { REMINDER_STATUSES } from '../../src/domain/reminders/constants';
import { OCCURRENCE_STATUSES } from '../../src/domain/reminders/occurrenceState';

describe('repeatPlanner', () => {
  const baseReminder = {
    id: 'rem-1',
    title: 'Take medication',
    status: REMINDER_STATUSES.ACTIVE,
    dueAtUtc: '2026-12-25T08:00:00.000Z',
    timezoneId: 'UTC',
  };

  test('plans primary + bounded repeat-until-acknowledged alerts before acknowledgment', () => {
    const now = new Date('2026-12-25T07:50:00.000Z');
    const schedule = {
      id: 'sched-1',
      endCondition: REPEAT_END_CONDITIONS.ACKNOWLEDGED,
      intervalValue: 20,
      intervalUnit: INTERVAL_UNITS.MINUTES,
    };

    const planned = planNotificationsForReminder({
      reminder: baseReminder,
      occurrence: { id: 'occ-1', status: OCCURRENCE_STATUSES.PENDING },
      schedule,
      now,
      maxRepeatsPerOccurrence: 3,
    });

    expect(planned).toHaveLength(4); // 1 primary + 3 repeats
    expect(planned[0].kind).toBe('primary');
    expect(planned[0].fireAtUtc).toBe('2026-12-25T08:00:00.000Z');
    expect(planned[1].kind).toBe('repeat');
    expect(planned[1].fireAtUtc).toBe('2026-12-25T08:20:00.000Z');
    expect(planned[3].fireAtUtc).toBe('2026-12-25T09:00:00.000Z');
  });

  test('stops repeat-until-acknowledged alerts once acknowledged', () => {
    const now = new Date('2026-12-25T08:05:00.000Z');
    const schedule = {
      id: 'sched-1',
      endCondition: REPEAT_END_CONDITIONS.ACKNOWLEDGED,
      intervalValue: 20,
      intervalUnit: INTERVAL_UNITS.MINUTES,
    };

    const planned = planNotificationsForReminder({
      reminder: baseReminder,
      occurrence: { id: 'occ-1', status: OCCURRENCE_STATUSES.ACKNOWLEDGED },
      schedule,
      now,
    });

    expect(planned).toHaveLength(0);
  });

  test('continues repeat-until-completed alerts after acknowledgment and stops on completion', () => {
    const now = new Date('2026-12-25T08:05:00.000Z');
    const schedule = {
      id: 'sched-1',
      endCondition: REPEAT_END_CONDITIONS.COMPLETED,
      intervalValue: 20,
      intervalUnit: INTERVAL_UNITS.MINUTES,
    };

    const afterAck = planNotificationsForReminder({
      reminder: baseReminder,
      occurrence: { id: 'occ-1', status: OCCURRENCE_STATUSES.ACKNOWLEDGED },
      schedule,
      now,
      maxRepeatsPerOccurrence: 2,
    });
    expect(afterAck).toHaveLength(2);
    expect(afterAck[0].fireAtUtc).toBe('2026-12-25T08:20:00.000Z');

    const afterComplete = planNotificationsForReminder({
      reminder: baseReminder,
      occurrence: { id: 'occ-1', status: OCCURRENCE_STATUSES.COMPLETED },
      schedule,
      now,
    });
    expect(afterComplete).toHaveLength(0);
  });

  test('plans advance-notice alert before primary due date', () => {
    const now = new Date('2026-12-20T08:00:00.000Z');
    const billReminder = {
      ...baseReminder,
      dueAtUtc: '2026-12-25T08:00:00.000Z',
      advanceNoticeMinutes: 4320, // 3 days before = Dec 22 08:00
    };

    const planned = planNotificationsForReminder({
      reminder: billReminder,
      now,
    });

    expect(planned).toHaveLength(2);
    expect(planned[0].kind).toBe('advance');
    expect(planned[0].fireAtUtc).toBe('2026-12-22T08:00:00.000Z');
    expect(planned[1].kind).toBe('primary');
    expect(planned[1].fireAtUtc).toBe('2026-12-25T08:00:00.000Z');
  });

  test('schedules advance notice even when due date is beyond 7-day horizon', () => {
    const now = new Date('2026-12-16T08:00:00.000Z');
    const billReminder = {
      ...baseReminder,
      dueAtUtc: '2026-12-25T08:00:00.000Z', // 9 days out
      advanceNoticeMinutes: 4320, // 3 days before -> Dec 22 (6 days out, inside horizon)
    };

    const planned = planNotificationsForReminder({
      reminder: billReminder,
      now,
    });

    expect(planned).toHaveLength(1);
    expect(planned[0].kind).toBe('advance');
    expect(planned[0].fireAtUtc).toBe('2026-12-22T08:00:00.000Z');
  });

  test('respects max_count end condition', () => {
    const now = new Date('2026-12-25T07:50:00.000Z');
    const schedule = {
      id: 'sched-1',
      endCondition: REPEAT_END_CONDITIONS.MAX_COUNT,
      intervalValue: 15,
      intervalUnit: INTERVAL_UNITS.MINUTES,
      maxOccurrences: 3, // 1 primary + 2 repeats
    };

    const planned = planNotificationsForReminder({
      reminder: baseReminder,
      schedule,
      now,
    });

    expect(planned).toHaveLength(3);
  });

  test('formatRepeatSummary describes end conditions clearly', () => {
    expect(
      formatRepeatSummary({
        endCondition: REPEAT_END_CONDITIONS.ACKNOWLEDGED,
        intervalValue: 20,
        intervalUnit: INTERVAL_UNITS.MINUTES,
      })
    ).toBe('Repeat every 20 minutes until acknowledged');

    expect(
      formatRepeatSummary({
        endCondition: REPEAT_END_CONDITIONS.COMPLETED,
        intervalValue: 1,
        intervalUnit: INTERVAL_UNITS.HOURS,
      })
    ).toBe('Repeat every 1 hour until completed');
  });
});
