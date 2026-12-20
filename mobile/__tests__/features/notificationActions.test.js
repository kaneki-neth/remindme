import { SNOOZE_PRESETS } from '../../src/domain/notifications/snooze';
import { REMINDER_STATUSES } from '../../src/domain/reminders/constants';
import { OCCURRENCE_STATUSES } from '../../src/domain/reminders/occurrenceState';
import {
  acknowledgeReminder,
  completeReminder,
  handleNotificationResponse,
  snoozeReminder,
} from '../../src/features/notifications/actions';
import { SCHEDULING_STATUSES } from '../../src/repositories/scheduleRepository';
import { SNOOZE_STATUSES } from '../../src/repositories/snoozeRepository';
import { NOTIFICATION_ACTION_IDS } from '../../src/services/notifications/expoNotificationAdapter';

jest.mock('expo-crypto', () => {
  let counter = 0;
  return {
    randomUUID: jest.fn(
      () => `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`
    ),
  };
});

function createInMemoryActionsDb() {
  const reminders = new Map([
    [
      'rem-1',
      {
        id: 'rem-1',
        title: 'Take vitamins',
        description: 'With water',
        status: REMINDER_STATUSES.ACTIVE,
        priority: 'normal',
        category_id: null,
        category_name: null,
        due_at_utc: '2026-12-21T08:00:00.000Z',
        timezone_id: 'Asia/Manila',
        created_at_utc: '2026-12-20T00:00:00.000Z',
        updated_at_utc: '2026-12-20T00:00:00.000Z',
        deleted_at_utc: null,
      },
    ],
  ]);

  const schedules = new Map([
    [
      'sched-1',
      {
        id: 'sched-1',
        reminder_id: 'rem-1',
        schedule_type: 'one_time',
        starts_at_utc: '2026-12-21T08:00:00.000Z',
        timezone_id: 'Asia/Manila',
        end_condition: 'none',
        enabled: 1,
        device_notification_id: 'os-sched-1',
        scheduling_status: SCHEDULING_STATUSES.SCHEDULED,
        last_error: null,
        created_at_utc: '2026-12-20T00:00:00.000Z',
        updated_at_utc: '2026-12-20T00:00:00.000Z',
      },
    ],
  ]);

  const occurrences = new Map();
  const snoozes = new Map();
  const events = [];

  return {
    reminders,
    schedules,
    occurrences,
    snoozes,
    events,
    getFirstAsync: jest.fn(async (sql, params = []) => {
      if (sql.includes('FROM reminders r')) {
        const row = reminders.get(params[0]);
        return row && row.deleted_at_utc === null ? row : null;
      }
      if (sql.includes('FROM reminder_occurrences') && sql.includes('WHERE reminder_id = ?')) {
        const matching = Array.from(occurrences.values()).filter(
          (o) => o.reminder_id === params[0]
        );
        return matching[matching.length - 1] ?? null;
      }
      if (sql.includes('FROM reminder_occurrences') && sql.includes('WHERE id = ?')) {
        return occurrences.get(params[0]) ?? null;
      }
      if (sql.includes('FROM snooze_records') && sql.includes('WHERE id = ?')) {
        return snoozes.get(params[0]) ?? null;
      }
      if (sql.includes('FROM reminder_schedules') && sql.includes('WHERE id = ?')) {
        return schedules.get(params[0]) ?? null;
      }
      if (sql.includes('FROM app_meta')) {
        return null;
      }
      return null;
    }),
    getAllAsync: jest.fn(async (sql, params = []) => {
      if (sql.includes('FROM reminder_schedules')) {
        return Array.from(schedules.values()).filter((s) => s.reminder_id === params[0]);
      }
      if (sql.includes('FROM snooze_records')) {
        return Array.from(snoozes.values()).filter(
          (s) => s.reminder_id === params[0] && s.status === params[1]
        );
      }
      return [];
    }),
    runAsync: jest.fn(async (sql, params = []) => {
      if (sql.includes('INSERT INTO reminder_occurrences')) {
        const [
          id,
          reminder_id,
          scheduled_for_utc,
          timezone_id,
          status,
          acknowledged_at_utc,
          completed_at_utc,
          created_at_utc,
          updated_at_utc,
        ] = params;
        occurrences.set(id, {
          id,
          reminder_id,
          scheduled_for_utc,
          timezone_id,
          status,
          acknowledged_at_utc,
          completed_at_utc,
          created_at_utc,
          updated_at_utc,
        });
        return { changes: 1, lastInsertRowId: 1 };
      }

      if (sql.includes('UPDATE reminder_occurrences')) {
        const [status, acknowledged_at_utc, completed_at_utc, updated_at_utc, id] = params;
        const row = occurrences.get(id);
        if (row) {
          Object.assign(row, {
            status,
            acknowledged_at_utc,
            completed_at_utc,
            updated_at_utc,
          });
        }
        return { changes: row ? 1 : 0, lastInsertRowId: 0 };
      }

      if (sql.includes('UPDATE reminders') && sql.includes('SET status = ?')) {
        const [status, updated_at_utc, id] = params;
        const row = reminders.get(id);
        if (row) {
          row.status = status;
          row.updated_at_utc = updated_at_utc;
        }
        return { changes: row ? 1 : 0, lastInsertRowId: 0 };
      }

      if (sql.includes('UPDATE reminder_schedules')) {
        const [
          starts_at_utc,
          timezone_id,
          enabled,
          device_notification_id,
          scheduling_status,
          last_error,
          updated_at_utc,
          id,
        ] = params;
        const row = schedules.get(id);
        if (row) {
          Object.assign(row, {
            starts_at_utc,
            timezone_id,
            enabled,
            device_notification_id,
            scheduling_status,
            last_error,
            updated_at_utc,
          });
        }
        return { changes: row ? 1 : 0, lastInsertRowId: 0 };
      }

      if (sql.includes('INSERT INTO snooze_records')) {
        const [
          id,
          reminder_id,
          occurrence_id,
          original_notification_id,
          device_notification_id,
          snoozed_until_utc,
          status,
          created_at_utc,
          updated_at_utc,
        ] = params;
        snoozes.set(id, {
          id,
          reminder_id,
          occurrence_id,
          original_notification_id,
          device_notification_id,
          snoozed_until_utc,
          status,
          created_at_utc,
          updated_at_utc,
        });
        return { changes: 1, lastInsertRowId: 1 };
      }

      if (sql.includes('UPDATE snooze_records')) {
        const [status, updated_at_utc, id] = params;
        const row = snoozes.get(id);
        if (row) {
          row.status = status;
          row.updated_at_utc = updated_at_utc;
        }
        return { changes: row ? 1 : 0, lastInsertRowId: 0 };
      }

      if (sql.includes('INSERT INTO notification_events')) {
        events.push({ eventType: params[4], details: params[6] });
        return { changes: 1, lastInsertRowId: 1 };
      }

      return { changes: 0, lastInsertRowId: 0 };
    }),
  };
}

function createMockAdapter() {
  let notifCounter = 0;
  return {
    getPermissionStatus: jest.fn(async () => ({
      status: 'granted',
      granted: true,
      canAskAgain: true,
    })),
    scheduleOneTime: jest.fn(async () => ({
      deviceNotificationId: `os-snooze-${++notifCounter}`,
    })),
    cancel: jest.fn(async () => {}),
  };
}

describe('notification actions (Acknowledge, Complete, Snooze)', () => {
  test('acknowledgeReminder records acknowledgment without completing reminder and is idempotent', async () => {
    const db = createInMemoryActionsDb();
    const t1 = new Date('2026-12-20T12:00:00.000Z');
    const t2 = new Date('2026-12-20T12:05:00.000Z');

    const first = await acknowledgeReminder(db, 'rem-1', { now: t1 });
    expect(first.changed).toBe(true);
    expect(first.occurrence.status).toBe(OCCURRENCE_STATUSES.ACKNOWLEDGED);
    expect(first.occurrence.acknowledgedAtUtc).toBe('2026-12-20T12:00:00.000Z');
    expect(first.occurrence.completedAtUtc).toBeNull();
    expect(db.reminders.get('rem-1').status).toBe(REMINDER_STATUSES.ACTIVE);

    // Duplicate acknowledge must be a safe no-op
    const second = await acknowledgeReminder(db, 'rem-1', { now: t2 });
    expect(second.changed).toBe(false);
    expect(second.occurrence.acknowledgedAtUtc).toBe('2026-12-20T12:00:00.000Z');
  });

  test('snoozeReminder creates one valid later notification without mutating reminder dueAtUtc', async () => {
    const db = createInMemoryActionsDb();
    const adapter = createMockAdapter();
    const t1 = new Date('2026-12-20T12:00:00.000Z');

    const first = await snoozeReminder(db, 'rem-1', {
      preset: SNOOZE_PRESETS.FIFTEEN_MINUTES,
      adapter,
      now: t1,
    });
    expect(first.error).toBeNull();
    expect(first.snooze.snoozedUntilUtc).toBe('2026-12-20T12:15:00.000Z');
    expect(first.snooze.deviceNotificationId).toBe('os-snooze-1');
    // Original reminder due_at_utc must remain untouched
    expect(db.reminders.get('rem-1').due_at_utc).toBe('2026-12-21T08:00:00.000Z');

    // Second snooze replaces the first active snooze
    const second = await snoozeReminder(db, 'rem-1', {
      preset: SNOOZE_PRESETS.THIRTY_MINUTES,
      adapter,
      now: t1,
    });
    expect(adapter.cancel).toHaveBeenCalledWith('os-snooze-1');
    expect(second.snooze.deviceNotificationId).toBe('os-snooze-2');
    const activeSnoozes = Array.from(db.snoozes.values()).filter(
      (s) => s.status === SNOOZE_STATUSES.ACTIVE
    );
    expect(activeSnoozes).toHaveLength(1);
  });

  test('completeReminder cancels scheduled notification and active snooze, and is idempotent', async () => {
    const db = createInMemoryActionsDb();
    const adapter = createMockAdapter();
    const t1 = new Date('2026-12-20T12:00:00.000Z');
    const t2 = new Date('2026-12-20T12:05:00.000Z');

    await snoozeReminder(db, 'rem-1', {
      preset: SNOOZE_PRESETS.FIFTEEN_MINUTES,
      adapter,
      now: t1,
    });

    const completed = await completeReminder(db, 'rem-1', { adapter, now: t1 });
    expect(completed.changed).toBe(true);
    expect(completed.reminder.status).toBe(REMINDER_STATUSES.COMPLETED);
    expect(completed.occurrence.status).toBe(OCCURRENCE_STATUSES.COMPLETED);
    expect(completed.occurrence.completedAtUtc).toBe('2026-12-20T12:00:00.000Z');
    expect(adapter.cancel).toHaveBeenCalledWith('os-sched-1');
    expect(adapter.cancel).toHaveBeenCalledWith('os-snooze-1');

    // Duplicate complete must be a safe no-op
    const duplicate = await completeReminder(db, 'rem-1', { adapter, now: t2 });
    expect(duplicate.changed).toBe(false);
    expect(duplicate.occurrence.completedAtUtc).toBe('2026-12-20T12:00:00.000Z');
  });

  test('handleNotificationResponse dispatches action buttons and default tap', async () => {
    const db = createInMemoryActionsDb();
    const adapter = createMockAdapter();
    const now = new Date('2026-12-20T12:00:00.000Z');

    const ackResult = await handleNotificationResponse(
      db,
      {
        actionIdentifier: NOTIFICATION_ACTION_IDS.ACKNOWLEDGE,
        notification: {
          request: {
            identifier: 'os-sched-1',
            content: { data: { reminderId: 'rem-1' } },
          },
        },
      },
      { adapter, now }
    );
    expect(ackResult).toEqual({
      handled: true,
      reminderId: 'rem-1',
      action: NOTIFICATION_ACTION_IDS.ACKNOWLEDGE,
    });
    expect(db.reminders.get('rem-1').status).toBe(REMINDER_STATUSES.ACTIVE);

    const snoozeResult = await handleNotificationResponse(
      db,
      {
        actionIdentifier: NOTIFICATION_ACTION_IDS.SNOOZE_15M,
        notification: {
          request: {
            identifier: 'os-sched-1',
            content: { data: { reminderId: 'rem-1' } },
          },
        },
      },
      { adapter, now }
    );
    expect(snoozeResult.action).toBe(NOTIFICATION_ACTION_IDS.SNOOZE_15M);
    expect(adapter.scheduleOneTime).toHaveBeenCalledTimes(1);

    const completeResult = await handleNotificationResponse(
      db,
      {
        actionIdentifier: NOTIFICATION_ACTION_IDS.COMPLETE,
        notification: {
          request: {
            identifier: 'os-sched-1',
            content: { data: { reminderId: 'rem-1' } },
          },
        },
      },
      { adapter, now }
    );
    expect(completeResult.action).toBe(NOTIFICATION_ACTION_IDS.COMPLETE);
    expect(db.reminders.get('rem-1').status).toBe(REMINDER_STATUSES.COMPLETED);
  });
});
