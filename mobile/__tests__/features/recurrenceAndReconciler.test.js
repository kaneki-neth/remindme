import { SNOOZE_PRESETS } from '../../src/domain/notifications/snooze';
import {
  INTERVAL_UNITS,
  RECURRENCE_FREQUENCIES,
  RECURRENCE_MODES,
  REPEAT_END_CONDITIONS,
} from '../../src/domain/recurrence/constants';
import { REMINDER_STATUSES } from '../../src/domain/reminders/constants';
import { OCCURRENCE_STATUSES } from '../../src/domain/reminders/occurrenceState';
import {
  acknowledgeReminder,
  completeReminder,
  snoozeReminder,
} from '../../src/features/notifications/actions';
import {
  reconcileAllSchedules,
  reconcileReminderNotifications,
} from '../../src/features/notifications/reconciler';
import { SCHEDULING_STATUSES } from '../../src/repositories/scheduleRepository';

jest.mock('expo-crypto', () => {
  let counter = 0;
  return {
    randomUUID: jest.fn(
      () => `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`
    ),
  };
});

function createInMemoryPhase5Db({ initialReminders = [], initialRules = [], initialSchedules = [] } = {}) {
  const reminders = new Map(initialReminders.map((r) => [r.id, { ...r }]));
  const rules = new Map(initialRules.map((r) => [r.reminder_id, { ...r }]));
  const schedules = new Map(initialSchedules.map((s) => [s.id, { ...s }]));
  const occurrences = new Map();
  const snoozes = new Map();
  const scheduledNotifications = new Map();
  const events = [];

  return {
    reminders,
    rules,
    schedules,
    occurrences,
    snoozes,
    scheduledNotifications,
    events,
    getFirstAsync: jest.fn(async (sql, params = []) => {
      if (sql.includes('FROM reminders r') && sql.includes('WHERE r.id = ?')) {
        const row = reminders.get(params[0]);
        return row && row.deleted_at_utc === null ? row : null;
      }
      if (sql.includes('FROM recurrence_rules')) {
        return rules.get(params[0]) ?? null;
      }
      if (sql.includes('SELECT COUNT(*) AS total') && sql.includes('FROM reminder_occurrences')) {
        const count = Array.from(occurrences.values()).filter(
          (o) => o.reminder_id === params[0]
        ).length;
        return { total: count };
      }
      if (sql.includes('FROM reminder_occurrences') && sql.includes('WHERE reminder_id = ?')) {
        const matching = Array.from(occurrences.values())
          .filter((o) => o.reminder_id === params[0])
          .sort((a, b) => a.created_at_utc.localeCompare(b.created_at_utc));
        return matching[matching.length - 1] ?? null;
      }
      if (sql.includes('FROM reminder_occurrences') && sql.includes('WHERE id = ?')) {
        return occurrences.get(params[0]) ?? null;
      }
      if (sql.includes('FROM reminder_schedules') && sql.includes('WHERE id = ?')) {
        return schedules.get(params[0]) ?? null;
      }
      if (sql.includes('FROM reminder_schedules') && sql.includes('WHERE reminder_id = ?')) {
        return (
          Array.from(schedules.values()).find((s) => s.reminder_id === params[0]) ?? null
        );
      }
      if (sql.includes('FROM scheduled_notifications') && sql.includes('WHERE id = ?')) {
        return scheduledNotifications.get(params[0]) ?? null;
      }
      if (sql.includes('FROM snooze_records') && sql.includes('WHERE id = ?')) {
        return snoozes.get(params[0]) ?? null;
      }
      if (sql.includes('FROM app_meta')) {
        return null;
      }
      return null;
    }),
    getAllAsync: jest.fn(async (sql, params = []) => {
      if (sql.includes('FROM reminders r')) {
        const status = params[0];
        return Array.from(reminders.values()).filter(
          (r) => r.deleted_at_utc === null && (!status || r.status === status)
        );
      }
      if (sql.includes('FROM reminder_schedules')) {
        return Array.from(schedules.values()).filter((s) => s.reminder_id === params[0]);
      }
      if (sql.includes('FROM scheduled_notifications') && sql.includes('WHERE reminder_id = ?')) {
        return Array.from(scheduledNotifications.values()).filter(
          (n) => n.reminder_id === params[0] && n.status === params[1]
        );
      }
      if (sql.includes('FROM scheduled_notifications')) {
        return Array.from(scheduledNotifications.values()).filter(
          (n) => n.status === params[0]
        );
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
          completion_metadata_json,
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
          completion_metadata_json,
          created_at_utc,
          updated_at_utc,
        });
        return { changes: 1 };
      }
      if (sql.includes('UPDATE reminder_occurrences')) {
        const [status, acknowledged_at_utc, completed_at_utc, updated_at_utc, id] = params;
        const row = occurrences.get(id);
        if (row) {
          Object.assign(row, { status, acknowledged_at_utc, completed_at_utc, updated_at_utc });
        }
        return { changes: row ? 1 : 0 };
      }
      if (sql.includes('UPDATE reminders') && sql.includes('SET due_at_utc = ?')) {
        const [due_at_utc, updated_at_utc, id] = params;
        const row = reminders.get(id);
        if (row) {
          Object.assign(row, { due_at_utc, updated_at_utc });
        }
        return { changes: row ? 1 : 0 };
      }
      if (sql.includes('UPDATE reminders') && sql.includes('SET status = ?')) {
        const [status, updated_at_utc, id] = params;
        const row = reminders.get(id);
        if (row) {
          Object.assign(row, { status, updated_at_utc });
        }
        return { changes: row ? 1 : 0 };
      }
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
        return { changes: 1 };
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
        const row = schedules.get(id);
        if (row) {
          Object.assign(row, {
            schedule_type: schedule_type ?? row.schedule_type,
            starts_at_utc,
            timezone_id,
            interval_value,
            interval_unit,
            end_condition: end_condition ?? row.end_condition,
            ends_at_utc,
            max_occurrences,
            enabled,
            device_notification_id,
            scheduling_status,
            last_error,
            updated_at_utc,
          });
        }
        return { changes: row ? 1 : 0 };
      }
      if (sql.includes('INSERT INTO scheduled_notifications')) {
        const [
          id,
          reminder_id,
          occurrence_id,
          schedule_id,
          device_notification_id,
          fire_at_utc,
          kind,
          status,
          created_at_utc,
          updated_at_utc,
        ] = params;
        scheduledNotifications.set(id, {
          id,
          reminder_id,
          occurrence_id,
          schedule_id,
          device_notification_id,
          fire_at_utc,
          kind,
          status,
          created_at_utc,
          updated_at_utc,
        });
        return { changes: 1 };
      }
      if (sql.includes('UPDATE scheduled_notifications')) {
        const [status, updated_at_utc, id] = params;
        const row = scheduledNotifications.get(id);
        if (row) {
          Object.assign(row, { status, updated_at_utc });
        }
        return { changes: row ? 1 : 0 };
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
        return { changes: 1 };
      }
      if (sql.includes('UPDATE snooze_records')) {
        const [status, updated_at_utc, id] = params;
        const row = snoozes.get(id);
        if (row) {
          Object.assign(row, { status, updated_at_utc });
        }
        return { changes: row ? 1 : 0 };
      }
      if (sql.includes('INSERT INTO notification_events')) {
        events.push(params);
        return { changes: 1 };
      }
      return { changes: 0 };
    }),
  };
}

function createMockAdapter() {
  let seq = 0;
  const pending = new Map();

  return {
    pending,
    getPermissionStatus: jest.fn(async () => ({
      status: 'granted',
      granted: true,
      canAskAgain: true,
    })),
    scheduleOneTime: jest.fn(async ({ triggerDate, title, body, data }) => {
      const id = `os-notif-${++seq}`;
      pending.set(id, {
        identifier: id,
        trigger: triggerDate,
        content: { title, body, data },
      });
      return { deviceNotificationId: id };
    }),
    cancel: jest.fn(async (id) => {
      pending.delete(id);
    }),
    listPending: jest.fn(async () => Array.from(pending.values())),
  };
}

describe('Phase 5 recurrence, repeat-until, and reconciliation', () => {
  test('acknowledge stops repeat-until-acknowledged but keeps repeat-until-completed active', async () => {
    const now = new Date('2026-12-25T07:50:00.000Z');
    const db = createInMemoryPhase5Db({
      initialReminders: [
        {
          id: 'rem-ack',
          title: 'Ack repeat',
          description: null,
          status: REMINDER_STATUSES.ACTIVE,
          priority: 'normal',
          category_id: null,
          category_name: null,
          due_at_utc: '2026-12-25T08:00:00.000Z',
          timezone_id: 'UTC',
          created_at_utc: '2026-12-24T00:00:00.000Z',
          updated_at_utc: '2026-12-24T00:00:00.000Z',
          deleted_at_utc: null,
        },
        {
          id: 'rem-comp',
          title: 'Complete repeat',
          description: null,
          status: REMINDER_STATUSES.ACTIVE,
          priority: 'normal',
          category_id: null,
          category_name: null,
          due_at_utc: '2026-12-25T08:00:00.000Z',
          timezone_id: 'UTC',
          created_at_utc: '2026-12-24T00:00:00.000Z',
          updated_at_utc: '2026-12-24T00:00:00.000Z',
          deleted_at_utc: null,
        },
      ],
      initialSchedules: [
        {
          id: 'sched-ack',
          reminder_id: 'rem-ack',
          schedule_type: 'interval',
          starts_at_utc: '2026-12-25T08:00:00.000Z',
          timezone_id: 'UTC',
          interval_value: 20,
          interval_unit: INTERVAL_UNITS.MINUTES,
          end_condition: REPEAT_END_CONDITIONS.ACKNOWLEDGED,
          ends_at_utc: null,
          max_occurrences: null,
          enabled: 1,
          device_notification_id: null,
          scheduling_status: SCHEDULING_STATUSES.UNSCHEDULED,
          last_error: null,
          created_at_utc: '2026-12-24T00:00:00.000Z',
          updated_at_utc: '2026-12-24T00:00:00.000Z',
        },
        {
          id: 'sched-comp',
          reminder_id: 'rem-comp',
          schedule_type: 'interval',
          starts_at_utc: '2026-12-25T08:00:00.000Z',
          timezone_id: 'UTC',
          interval_value: 20,
          interval_unit: INTERVAL_UNITS.MINUTES,
          end_condition: REPEAT_END_CONDITIONS.COMPLETED,
          ends_at_utc: null,
          max_occurrences: null,
          enabled: 1,
          device_notification_id: null,
          scheduling_status: SCHEDULING_STATUSES.UNSCHEDULED,
          last_error: null,
          created_at_utc: '2026-12-24T00:00:00.000Z',
          updated_at_utc: '2026-12-24T00:00:00.000Z',
        },
      ],
    });
    const adapter = createMockAdapter();

    await reconcileReminderNotifications(db, 'rem-ack', {
      adapter,
      now,
      maxRepeatsPerOccurrence: 2,
    });
    await reconcileReminderNotifications(db, 'rem-comp', {
      adapter,
      now,
      maxRepeatsPerOccurrence: 2,
    });
    expect(adapter.pending.size).toBe(6); // 3 per reminder

    // Acknowledge rem-ack -> cancels its 3 pending alerts, keeps reminder active
    const ackRes = await acknowledgeReminder(db, 'rem-ack', { adapter, now });
    expect(ackRes.occurrence.status).toBe(OCCURRENCE_STATUSES.ACKNOWLEDGED);
    expect(db.reminders.get('rem-ack').status).toBe(REMINDER_STATUSES.ACTIVE);
    expect(adapter.pending.size).toBe(3);

    // Acknowledge rem-comp -> does NOT cancel its 3 pending alerts
    const compAckRes = await acknowledgeReminder(db, 'rem-comp', { adapter, now });
    expect(compAckRes.occurrence.status).toBe(OCCURRENCE_STATUSES.ACKNOWLEDGED);
    expect(adapter.pending.size).toBe(3);
  });

  test('completing a recurring reminder preserves history, advances due date, and schedules next occurrence', async () => {
    const start = new Date(2026, 11, 25, 8, 0, 0, 0);
    const db = createInMemoryPhase5Db({
      initialReminders: [
        {
          id: 'rem-rec',
          title: 'Daily standup',
          description: null,
          status: REMINDER_STATUSES.ACTIVE,
          priority: 'normal',
          category_id: null,
          category_name: null,
          due_at_utc: start.toISOString(),
          timezone_id: 'UTC',
          created_at_utc: '2026-12-24T00:00:00.000Z',
          updated_at_utc: '2026-12-24T00:00:00.000Z',
          deleted_at_utc: null,
        },
      ],
      initialRules: [
        {
          id: 'rule-1',
          reminder_id: 'rem-rec',
          mode: RECURRENCE_MODES.FIXED_SCHEDULE,
          frequency: RECURRENCE_FREQUENCIES.DAILY,
          interval_value: 1,
          interval_unit: null,
          weekdays_json: null,
          day_of_month: null,
          time_of_day: '08:00',
          timezone_id: 'UTC',
          start_date_utc: start.toISOString(),
          end_date_utc: null,
          max_occurrences: 2,
          created_at_utc: '2026-12-24T00:00:00.000Z',
          updated_at_utc: '2026-12-24T00:00:00.000Z',
        },
      ],
    });
    const adapter = createMockAdapter();

    // Snooze first to verify snooze does not corrupt recurrence
    const snoozeRes = await snoozeReminder(db, 'rem-rec', {
      preset: SNOOZE_PRESETS.FIFTEEN_MINUTES,
      adapter,
      now: start,
    });
    expect(snoozeRes.error).toBeNull();
    expect(db.rules.get('rem-rec').frequency).toBe(RECURRENCE_FREQUENCIES.DAILY);

    // Complete occurrence 1 -> creates occurrence 2 for Dec 26 08:00, reminder stays ACTIVE
    const firstComplete = await completeReminder(db, 'rem-rec', {
      adapter,
      now: start,
    });
    expect(firstComplete.occurrence.status).toBe(OCCURRENCE_STATUSES.COMPLETED);
    expect(firstComplete.nextOccurrence).not.toBeNull();
    expect(firstComplete.reminder.status).toBe(REMINDER_STATUSES.ACTIVE);
    expect(db.occurrences.size).toBe(2);

    // Complete occurrence 2 -> hits max_occurrences=2 -> marks reminder COMPLETED
    const secondNow = new Date(firstComplete.nextOccurrence.scheduledForUtc);
    const secondComplete = await completeReminder(db, 'rem-rec', {
      adapter,
      now: secondNow,
    });
    expect(secondComplete.nextOccurrence).toBeNull();
    expect(secondComplete.reminder.status).toBe(REMINDER_STATUSES.COMPLETED);
    expect(db.occurrences.size).toBe(2);
  });

  test('reconcileAllSchedules cancels orphaned OS notifications and enforces global cap', async () => {
    const now = new Date('2026-12-25T07:00:00.000Z');
    const db = createInMemoryPhase5Db({
      initialReminders: [
        {
          id: 'rem-1',
          title: 'Frequent reminder',
          description: null,
          status: REMINDER_STATUSES.ACTIVE,
          priority: 'high',
          category_id: null,
          category_name: null,
          due_at_utc: '2026-12-25T08:00:00.000Z',
          timezone_id: 'UTC',
          created_at_utc: '2026-12-24T00:00:00.000Z',
          updated_at_utc: '2026-12-24T00:00:00.000Z',
          deleted_at_utc: null,
        },
      ],
      initialSchedules: [
        {
          id: 'sched-1',
          reminder_id: 'rem-1',
          schedule_type: 'interval',
          starts_at_utc: '2026-12-25T08:00:00.000Z',
          timezone_id: 'UTC',
          interval_value: 15,
          interval_unit: INTERVAL_UNITS.MINUTES,
          end_condition: REPEAT_END_CONDITIONS.COMPLETED,
          ends_at_utc: null,
          max_occurrences: null,
          enabled: 1,
          device_notification_id: null,
          scheduling_status: SCHEDULING_STATUSES.UNSCHEDULED,
          last_error: null,
          created_at_utc: '2026-12-24T00:00:00.000Z',
          updated_at_utc: '2026-12-24T00:00:00.000Z',
        },
      ],
    });
    const adapter = createMockAdapter();

    // Seed an orphaned OS notification belonging to a deleted reminder
    adapter.pending.set('orphan-1', {
      identifier: 'orphan-1',
      content: { data: { reminderId: 'deleted-rem' } },
    });

    const summary = await reconcileAllSchedules(db, {
      adapter,
      now,
      maxGlobalNotifications: 3,
      maxRepeatsPerOccurrence: 5,
    });

    expect(summary.permissionGranted).toBe(true);
    expect(summary.scheduledCount).toBe(3);
    expect(summary.skippedByCapCount).toBe(3); // 6 desired (1 primary + 5 repeats) - 3 cap
    expect(summary.cancelledCount).toBe(1); // orphan-1 cancelled
    expect(adapter.pending.has('orphan-1')).toBe(false);
    expect(adapter.pending.size).toBe(3);
  });
});
