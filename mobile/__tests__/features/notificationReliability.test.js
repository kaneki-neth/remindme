import {
  RECURRENCE_FREQUENCIES,
  RECURRENCE_MODES,
} from '../../src/domain/recurrence/constants';
import { REMINDER_STATUSES } from '../../src/domain/reminders/constants';
import { collectNotificationDiagnostics } from '../../src/features/notifications/diagnostics';
import {
  LAST_PERMISSION_META_KEY,
  LAST_TIMEZONE_META_KEY,
  runReliabilityCheckAndReconcile,
} from '../../src/features/notifications/reliability';
import { NOTIFICATION_EVENT_TYPES } from '../../src/repositories/notificationEventRepository';
import { SCHEDULED_NOTIFICATION_STATUSES } from '../../src/repositories/scheduledNotificationRepository';

jest.mock('expo-crypto', () => {
  let counter = 0;
  return {
    randomUUID: jest.fn(
      () => `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`
    ),
  };
});

function createInMemoryReliabilityDb({
  initialReminders = [],
  initialRules = [],
  initialMeta = {},
  initialScheduled = [],
  initialEvents = [],
} = {}) {
  const reminders = new Map(initialReminders.map((r) => [r.id, { ...r }]));
  const rules = new Map(initialRules.map((r) => [r.reminder_id, { ...r }]));
  const meta = new Map(
    Object.entries(initialMeta).map(([key, value]) => [
      key,
      { key, value, updated_at_utc: '2026-12-24T00:00:00.000Z' },
    ])
  );
  const schedules = new Map();
  const scheduledNotifications = new Map(
    initialScheduled.map((s) => [s.id, { ...s }])
  );
  const events = [...initialEvents];

  return {
    reminders,
    rules,
    meta,
    schedules,
    scheduledNotifications,
    events,
    getFirstAsync: jest.fn(async (sql, params = []) => {
      if (sql.includes('FROM app_meta')) {
        return meta.get(params[0]) ?? null;
      }
      if (sql.includes('FROM reminders r') && sql.includes('WHERE r.id = ?')) {
        const row = reminders.get(params[0]);
        return row && row.deleted_at_utc === null ? row : null;
      }
      if (sql.includes('FROM recurrence_rules')) {
        return rules.get(params[0]) ?? null;
      }
      if (sql.includes('FROM reminder_schedules') && sql.includes('WHERE id = ?')) {
        return schedules.get(params[0]) ?? null;
      }
      if (sql.includes('FROM reminder_schedules') && sql.includes('WHERE reminder_id = ?')) {
        return Array.from(schedules.values()).find((s) => s.reminder_id === params[0]) ?? null;
      }
      if (sql.includes('FROM scheduled_notifications') && sql.includes('WHERE id = ?')) {
        return scheduledNotifications.get(params[0]) ?? null;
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
      if (sql.includes('FROM scheduled_notifications') && sql.includes('WHERE status = ?')) {
        return Array.from(scheduledNotifications.values()).filter(
          (n) => n.status === params[0]
        );
      }
      if (sql.includes('FROM notification_events') && sql.includes('WHERE event_type = ?')) {
        return events.filter((e) => e.event_type === params[0]).slice(0, params[1] ?? 5);
      }
      return [];
    }),
    runAsync: jest.fn(async (sql, params = []) => {
      if (sql.includes('INSERT INTO app_meta')) {
        const [key, value, updated_at_utc] = params;
        meta.set(key, { key, value, updated_at_utc });
        return { changes: 1 };
      }
      if (sql.includes('UPDATE recurrence_rules')) {
        const reminderId = params[12];
        const existing = rules.get(reminderId);
        if (existing) {
          existing.timezone_id = params[7];
          existing.updated_at_utc = params[11];
        }
        return { changes: existing ? 1 : 0 };
      }
      if (sql.includes('UPDATE reminders') && sql.includes('SET due_at_utc = ?')) {
        const [due_at_utc, updated_at_utc, id] = params;
        const row = reminders.get(id);
        if (row) {
          row.due_at_utc = due_at_utc;
          row.updated_at_utc = updated_at_utc;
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
        const id = params[13];
        const existing = schedules.get(id);
        if (existing) {
          existing.device_notification_id = params[9];
          existing.scheduling_status = params[10];
          existing.updated_at_utc = params[12];
        }
        return { changes: existing ? 1 : 0 };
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
        const existing = scheduledNotifications.get(id);
        if (existing) {
          existing.status = status;
          existing.updated_at_utc = updated_at_utc;
        }
        return { changes: existing ? 1 : 0 };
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
        return { changes: 1 };
      }
      return { changes: 0 };
    }),
  };
}

function createMockAdapter({ granted = true, pending = [] } = {}) {
  let seq = 0;
  const pendingMap = new Map(pending.map((p) => [p.identifier, p]));

  return {
    pendingMap,
    getPermissionStatus: jest.fn(async () => ({
      status: granted ? 'granted' : 'denied',
      granted,
      canAskAgain: !granted,
    })),
    scheduleOneTime: jest.fn(async ({ triggerDate, title, body, data }) => {
      const id = `os-rel-${++seq}`;
      pendingMap.set(id, { identifier: id, trigger: triggerDate, content: { title, body, data } });
      return { deviceNotificationId: id };
    }),
    cancel: jest.fn(async (id) => {
      pendingMap.delete(id);
    }),
    listPending: jest.fn(async () => Array.from(pendingMap.values())),
  };
}

describe('Phase 7 notification reliability and diagnostics', () => {
  test('timezone change realigns fixed-schedule recurrence while preserving one-time UTC instant', async () => {
    const now = new Date('2026-12-25T10:00:00.000Z');
    const oneTimeInstant = '2026-12-26T15:00:00.000Z';

    const db = createInMemoryReliabilityDb({
      initialMeta: {
        [LAST_TIMEZONE_META_KEY]: 'America/New_York',
        [LAST_PERMISSION_META_KEY]: 'granted',
      },
      initialReminders: [
        {
          id: 'rem-fixed',
          title: 'Daily morning check',
          description: null,
          status: REMINDER_STATUSES.ACTIVE,
          priority: 'normal',
          category_id: null,
          category_name: null,
          due_at_utc: '2026-12-25T08:00:00.000Z',
          timezone_id: 'America/New_York',
          created_at_utc: '2026-12-24T00:00:00.000Z',
          updated_at_utc: '2026-12-24T00:00:00.000Z',
          deleted_at_utc: null,
        },
        {
          id: 'rem-onetime',
          title: 'Flight departure',
          description: null,
          status: REMINDER_STATUSES.ACTIVE,
          priority: 'urgent',
          category_id: null,
          category_name: null,
          due_at_utc: oneTimeInstant,
          timezone_id: 'America/New_York',
          created_at_utc: '2026-12-24T00:00:00.000Z',
          updated_at_utc: '2026-12-24T00:00:00.000Z',
          deleted_at_utc: null,
        },
      ],
      initialRules: [
        {
          id: 'rule-1',
          reminder_id: 'rem-fixed',
          mode: RECURRENCE_MODES.FIXED_SCHEDULE,
          frequency: RECURRENCE_FREQUENCIES.DAILY,
          interval_value: 1,
          interval_unit: null,
          weekdays_json: null,
          day_of_month: null,
          time_of_day: '08:00',
          timezone_id: 'America/New_York',
          start_date_utc: '2026-12-25T08:00:00.000Z',
          end_date_utc: null,
          max_occurrences: null,
          created_at_utc: '2026-12-24T00:00:00.000Z',
          updated_at_utc: '2026-12-24T00:00:00.000Z',
        },
      ],
    });
    const adapter = createMockAdapter({ granted: true });

    const result = await runReliabilityCheckAndReconcile(db, {
      adapter,
      now,
      currentTimezoneId: 'Asia/Manila',
    });

    expect(result.timezoneChanged).toBe(true);
    expect(result.fixedRecurrencesAdjusted).toBe(1);
    expect(db.rules.get('rem-fixed').timezone_id).toBe('Asia/Manila');
    expect(db.reminders.get('rem-onetime').due_at_utc).toBe(oneTimeInstant);
    expect(db.meta.get(LAST_TIMEZONE_META_KEY).value).toBe('Asia/Manila');
    expect(result.reconcileSummary.scheduledCount).toBe(2);
  });

  test('permission change from denied to granted triggers reconciliation and persists new status', async () => {
    const now = new Date('2026-12-25T10:00:00.000Z');
    const db = createInMemoryReliabilityDb({
      initialMeta: {
        [LAST_TIMEZONE_META_KEY]: 'UTC',
        [LAST_PERMISSION_META_KEY]: 'denied',
      },
      initialReminders: [
        {
          id: 'rem-1',
          title: 'Take meds',
          description: null,
          status: REMINDER_STATUSES.ACTIVE,
          priority: 'high',
          category_id: null,
          category_name: null,
          due_at_utc: '2026-12-25T12:00:00.000Z',
          timezone_id: 'UTC',
          created_at_utc: '2026-12-24T00:00:00.000Z',
          updated_at_utc: '2026-12-24T00:00:00.000Z',
          deleted_at_utc: null,
        },
      ],
    });
    const adapter = createMockAdapter({ granted: true });

    const result = await runReliabilityCheckAndReconcile(db, {
      adapter,
      now,
      currentTimezoneId: 'UTC',
    });

    expect(result.permissionChanged).toBe(true);
    expect(result.currentPermissionStatus).toBe('granted');
    expect(db.meta.get(LAST_PERMISSION_META_KEY).value).toBe('granted');
    expect(result.reconcileSummary.scheduledCount).toBe(1);
  });

  test('collectNotificationDiagnostics reports drift and recent scheduling failures', async () => {
    const db = createInMemoryReliabilityDb({
      initialMeta: {
        [LAST_TIMEZONE_META_KEY]: 'UTC',
      },
      initialScheduled: [
        {
          id: 'sn-1',
          reminder_id: 'rem-1',
          occurrence_id: null,
          schedule_id: null,
          device_notification_id: 'os-missing-after-reboot',
          fire_at_utc: '2026-12-25T12:00:00.000Z',
          kind: 'primary',
          status: SCHEDULED_NOTIFICATION_STATUSES.SCHEDULED,
          created_at_utc: '2026-12-24T00:00:00.000Z',
          updated_at_utc: '2026-12-24T00:00:00.000Z',
        },
      ],
      initialEvents: [
        {
          id: 'ev-1',
          reminder_id: 'rem-1',
          schedule_id: null,
          device_notification_id: null,
          event_type: NOTIFICATION_EVENT_TYPES.SCHEDULING_FAILED,
          occurred_at_utc: '2026-12-24T09:00:00.000Z',
          details: 'Notification permission is denied.',
        },
      ],
    });
    const adapter = createMockAdapter({
      granted: true,
      pending: [
        {
          identifier: 'os-untracked',
          content: { data: { reminderId: 'rem-stale' } },
        },
      ],
    });

    const diag = await collectNotificationDiagnostics(db, {
      adapter,
      currentTimezoneId: 'Asia/Manila',
    });

    expect(diag.hasDrift).toBe(true);
    expect(diag.missingFromOsCount).toBe(1);
    expect(diag.untrackedInOsCount).toBe(1);
    expect(diag.timezoneDrift).toBe(true);
    expect(diag.recentFailures).toHaveLength(1);
    expect(diag.recentFailures[0].details).toMatch(/denied/i);
  });
});
