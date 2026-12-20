export const migration003 = {
  version: 3,
  name: '003_notification_schedules_and_events',
  async up(db) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS reminder_schedules (
        id TEXT PRIMARY KEY NOT NULL,
        reminder_id TEXT NOT NULL REFERENCES reminders(id) ON DELETE CASCADE,
        schedule_type TEXT NOT NULL DEFAULT 'one_time'
          CHECK (schedule_type IN ('one_time', 'interval', 'calendar', 'advance', 'overdue')),
        starts_at_utc TEXT,
        timezone_id TEXT NOT NULL,
        end_condition TEXT NOT NULL DEFAULT 'none'
          CHECK (end_condition IN ('none', 'acknowledged', 'completed', 'end_date', 'max_count')),
        enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
        device_notification_id TEXT,
        scheduling_status TEXT NOT NULL DEFAULT 'unscheduled'
          CHECK (scheduling_status IN ('unscheduled', 'scheduled', 'failed', 'cancelled')),
        last_error TEXT,
        created_at_utc TEXT NOT NULL,
        updated_at_utc TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS notification_events (
        id TEXT PRIMARY KEY NOT NULL,
        reminder_id TEXT NOT NULL REFERENCES reminders(id) ON DELETE CASCADE,
        schedule_id TEXT REFERENCES reminder_schedules(id) ON DELETE SET NULL,
        device_notification_id TEXT,
        event_type TEXT NOT NULL
          CHECK (event_type IN (
            'planned',
            'scheduled',
            'scheduling_failed',
            'action_received',
            'acknowledged',
            'snoozed',
            'cancelled'
          )),
        occurred_at_utc TEXT NOT NULL,
        details TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_reminder_schedules_reminder
        ON reminder_schedules (reminder_id);
      CREATE INDEX IF NOT EXISTS idx_notification_events_reminder
        ON notification_events (reminder_id, occurred_at_utc);
    `);
  },
};
