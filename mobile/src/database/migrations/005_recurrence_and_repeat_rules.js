export const migration005 = {
  version: 5,
  name: '005_recurrence_and_repeat_rules',
  async up(db) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS recurrence_rules (
        id TEXT PRIMARY KEY NOT NULL,
        reminder_id TEXT NOT NULL UNIQUE REFERENCES reminders(id) ON DELETE CASCADE,
        mode TEXT NOT NULL
          CHECK (mode IN ('fixed_schedule', 'completion_based')),
        frequency TEXT NOT NULL
          CHECK (frequency IN ('daily', 'weekly', 'monthly', 'yearly', 'interval')),
        interval_value INTEGER NOT NULL DEFAULT 1
          CHECK (interval_value >= 1),
        interval_unit TEXT
          CHECK (interval_unit IS NULL OR interval_unit IN ('minutes', 'hours', 'days', 'weeks', 'months')),
        weekdays_json TEXT,
        day_of_month INTEGER
          CHECK (day_of_month IS NULL OR (day_of_month >= 1 AND day_of_month <= 31)),
        time_of_day TEXT,
        timezone_id TEXT NOT NULL,
        start_date_utc TEXT NOT NULL,
        end_date_utc TEXT,
        max_occurrences INTEGER
          CHECK (max_occurrences IS NULL OR max_occurrences > 0),
        created_at_utc TEXT NOT NULL,
        updated_at_utc TEXT NOT NULL
      );

      ALTER TABLE reminder_schedules ADD COLUMN interval_value INTEGER;
      ALTER TABLE reminder_schedules ADD COLUMN interval_unit TEXT;
      ALTER TABLE reminder_schedules ADD COLUMN ends_at_utc TEXT;
      ALTER TABLE reminder_schedules ADD COLUMN max_occurrences INTEGER;

      CREATE TABLE IF NOT EXISTS scheduled_notifications (
        id TEXT PRIMARY KEY NOT NULL,
        reminder_id TEXT NOT NULL REFERENCES reminders(id) ON DELETE CASCADE,
        occurrence_id TEXT REFERENCES reminder_occurrences(id) ON DELETE SET NULL,
        schedule_id TEXT REFERENCES reminder_schedules(id) ON DELETE SET NULL,
        device_notification_id TEXT,
        fire_at_utc TEXT NOT NULL,
        kind TEXT NOT NULL DEFAULT 'primary'
          CHECK (kind IN ('primary', 'repeat')),
        status TEXT NOT NULL DEFAULT 'scheduled'
          CHECK (status IN ('scheduled', 'cancelled', 'failed')),
        created_at_utc TEXT NOT NULL,
        updated_at_utc TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_recurrence_rules_reminder
        ON recurrence_rules (reminder_id);
      CREATE INDEX IF NOT EXISTS idx_scheduled_notifications_reminder_status
        ON scheduled_notifications (reminder_id, status, fire_at_utc);
      CREATE INDEX IF NOT EXISTS idx_scheduled_notifications_device_id
        ON scheduled_notifications (device_notification_id);
    `);
  },
};
