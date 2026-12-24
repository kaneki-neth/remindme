import {
  DEFAULT_PRIVATE_BODY,
  DEFAULT_PRIVATE_TITLE,
} from '../../src/domain/notifications/content';
import { REMINDER_STATUSES } from '../../src/domain/reminders/constants';
import {
  cancelSchedulesForReminder,
  SHOW_DETAILS_META_KEY,
  syncOneTimeScheduleForReminder,
} from '../../src/features/notifications/scheduler';
import { NOTIFICATION_EVENT_TYPES } from '../../src/repositories/notificationEventRepository';
import { SCHEDULING_STATUSES } from '../../src/repositories/scheduleRepository';

jest.mock('expo-crypto', () => {
  let counter = 0;
  return {
    randomUUID: jest.fn(() => `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`),
  };
});

function createInMemoryNotificationDb({ showDetails = false } = {}) {
  const schedules = new Map();
  const events = [];
  const meta = new Map();

  if (showDetails) {
    meta.set(SHOW_DETAILS_META_KEY, {
      key: SHOW_DETAILS_META_KEY,
      value: 'true',
      updated_at_utc: '2026-12-20T00:00:00.000Z',
    });
  }

  return {
    schedules,
    events,
    getFirstAsync: jest.fn(async (sql, params = []) => {
      if (sql.includes('FROM app_meta')) {
        return meta.get(params[0]) ?? null;
      }
      if (sql.includes('FROM reminder_schedules') && sql.includes('WHERE reminder_id = ?')) {
        return (
          Array.from(schedules.values()).find(
            (s) => s.reminder_id === params[0] && s.schedule_type === 'one_time'
          ) ?? null
        );
      }
      if (sql.includes('FROM reminder_schedules') && sql.includes('WHERE id = ?')) {
        return schedules.get(params[0]) ?? null;
      }
      return null;
    }),
    getAllAsync: jest.fn(async (sql, params = []) => {
      if (sql.includes('FROM reminder_schedules')) {
        return Array.from(schedules.values()).filter((s) => s.reminder_id === params[0]);
      }
      return [];
    }),
    runAsync: jest.fn(async (sql, params = []) => {
      if (sql.includes('INSERT INTO reminder_schedules')) {
        const [
          id,
          reminder_id,
          schedule_type,
          starts_at_utc,
          timezone_id,
          interval_value,
          interval_unit,
          end_condition,
          ends_at_utc,
          max_occurrences,
          enabled,
          device_notification_id,
          scheduling_status,
          last_error,
          created_at_utc,
          updated_at_utc,
        ] = params;
        schedules.set(id, {
          id,
          reminder_id,
          schedule_type,
          starts_at_utc,
          timezone_id,
          interval_value,
          interval_unit,
          end_condition,
          ends_at_utc,
          max_occurrences,
          enabled,
          device_notification_id,
          scheduling_status,
          last_error,
          created_at_utc,
          updated_at_utc,
        });
        return { changes: 1, lastInsertRowId: 1 };
      }

      if (sql.includes('UPDATE reminder_schedules')) {
        const [
          schedule_type,
          starts_at_utc,
          timezone_id,
          interval_value,
          interval_unit,
          end_condition,
          ends_at_utc,
          max_occurrences,
          enabled,
          device_notification_id,
          scheduling_status,
          last_error,
          updated_at_utc,
          id,
        ] = params;
        const existing = schedules.get(id);
        if (existing) {
          Object.assign(existing, {
            schedule_type: schedule_type ?? existing.schedule_type,
            starts_at_utc,
            timezone_id,
            interval_value,
            interval_unit,
            end_condition: end_condition ?? existing.end_condition,
            ends_at_utc,
            max_occurrences,
            enabled,
            device_notification_id,
            scheduling_status,
            last_error,
            updated_at_utc,
          });
        }
        return { changes: existing ? 1 : 0, lastInsertRowId: 0 };
      }

      if (sql.includes('INSERT INTO notification_events')) {
        const [
          id,
          reminder_id,
          schedule_id,
          device_notification_id,
          event_type,
          occurred_at_utc,
          details,
        ] = params;
        events.push({
          id,
          reminder_id,
          schedule_id,
          device_notification_id,
          event_type,
          occurred_at_utc,
          details,
        });
        return { changes: 1, lastInsertRowId: 1 };
      }

      return { changes: 0, lastInsertRowId: 0 };
    }),
  };
}

function createMockAdapter(overrides = {}) {
  return {
    getPermissionStatus: jest.fn(async () => ({
      status: 'granted',
      granted: true,
      canAskAgain: true,
    })),
    scheduleOneTime: jest.fn(async () => ({ deviceNotificationId: 'os-notif-1' })),
    cancel: jest.fn(async () => {}),
    ...overrides,
  };
}

describe('notification scheduler', () => {
  const now = new Date('2026-12-20T12:00:00.000Z');
  const futureReminder = {
    id: 'rem-1',
    title: 'Doctor appointment',
    description: 'Bring lab results',
    status: REMINDER_STATUSES.ACTIVE,
    dueAtUtc: '2026-12-21T09:00:00.000Z',
    timezoneId: 'Asia/Manila',
  };

  test('schedules one-time notification with detailed content by default', async () => {
    const db = createInMemoryNotificationDb();
    const adapter = createMockAdapter();

    const schedule = await syncOneTimeScheduleForReminder(db, futureReminder, adapter, {
      now,
    });

    expect(adapter.scheduleOneTime).toHaveBeenCalledWith({
      triggerDate: new Date('2026-12-21T09:00:00.000Z'),
      title: 'Doctor appointment',
      subtitle: undefined,
      body: expect.stringContaining('Bring lab results'),
      data: { reminderId: 'rem-1' },
      soundMode: 'default',
      vibrate: true,
      showActions: true,
      fullScreenAlarm: false,
    });
    expect(schedule.schedulingStatus).toBe(SCHEDULING_STATUSES.SCHEDULED);
    expect(schedule.deviceNotificationId).toBe('os-notif-1');
    expect(db.events.map((e) => e.event_type)).toEqual([NOTIFICATION_EVENT_TYPES.SCHEDULED]);
  });

  test('uses detailed content when user opted in', async () => {
    const db = createInMemoryNotificationDb({ showDetails: true });
    const adapter = createMockAdapter();

    await syncOneTimeScheduleForReminder(db, futureReminder, adapter, { now });

    expect(adapter.scheduleOneTime).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Doctor appointment',
        body: expect.stringContaining('Bring lab results'),
      })
    );
  });

  test('records scheduling_failed without throwing when permission is denied', async () => {
    const db = createInMemoryNotificationDb();
    const adapter = createMockAdapter({
      getPermissionStatus: jest.fn(async () => ({
        status: 'denied',
        granted: false,
        canAskAgain: false,
      })),
    });

    const schedule = await syncOneTimeScheduleForReminder(db, futureReminder, adapter, {
      now,
    });

    expect(adapter.scheduleOneTime).not.toHaveBeenCalled();
    expect(schedule.schedulingStatus).toBe(SCHEDULING_STATUSES.FAILED);
    expect(schedule.lastError).toMatch(/denied/i);
    expect(db.events.map((e) => e.event_type)).toEqual([
      NOTIFICATION_EVENT_TYPES.SCHEDULING_FAILED,
    ]);
  });

  test('does not schedule when due time is in the past', async () => {
    const db = createInMemoryNotificationDb();
    const adapter = createMockAdapter();

    const schedule = await syncOneTimeScheduleForReminder(
      db,
      { ...futureReminder, dueAtUtc: '2026-12-20T10:00:00.000Z' },
      adapter,
      { now }
    );

    expect(adapter.scheduleOneTime).not.toHaveBeenCalled();
    expect(schedule.schedulingStatus).toBe(SCHEDULING_STATUSES.UNSCHEDULED);
    expect(schedule.lastError).toMatch(/past/i);
  });

  test('cancels obsolete OS notification when rescheduling an edited reminder', async () => {
    const db = createInMemoryNotificationDb();
    const adapter = createMockAdapter({
      scheduleOneTime: jest
        .fn()
        .mockResolvedValueOnce({ deviceNotificationId: 'os-notif-old' })
        .mockResolvedValueOnce({ deviceNotificationId: 'os-notif-new' }),
    });

    await syncOneTimeScheduleForReminder(db, futureReminder, adapter, { now });
    const rescheduled = await syncOneTimeScheduleForReminder(
      db,
      { ...futureReminder, dueAtUtc: '2026-12-22T10:00:00.000Z' },
      adapter,
      { now }
    );

    expect(adapter.cancel).toHaveBeenCalledWith('os-notif-old');
    expect(rescheduled.deviceNotificationId).toBe('os-notif-new');
    expect(rescheduled.schedulingStatus).toBe(SCHEDULING_STATUSES.SCHEDULED);
  });

  test('cancelSchedulesForReminder cancels OS notification and logs cancelled event', async () => {
    const db = createInMemoryNotificationDb();
    const adapter = createMockAdapter();

    await syncOneTimeScheduleForReminder(db, futureReminder, adapter, { now });
    await cancelSchedulesForReminder(db, 'rem-1', adapter, 'Reminder deleted.');

    expect(adapter.cancel).toHaveBeenCalledWith('os-notif-1');
    const stored = Array.from(db.schedules.values())[0];
    expect(stored.scheduling_status).toBe(SCHEDULING_STATUSES.CANCELLED);
    expect(stored.device_notification_id).toBeNull();
    expect(db.events[db.events.length - 1].event_type).toBe(
      NOTIFICATION_EVENT_TYPES.CANCELLED
    );
  });
});
