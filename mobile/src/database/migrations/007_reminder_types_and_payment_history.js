export const migration007 = {
  version: 7,
  name: '007_reminder_types_and_payment_history',
  async up(db) {
    await db.execAsync(`
      ALTER TABLE reminders ADD COLUMN reminder_type TEXT NOT NULL DEFAULT 'general';
      ALTER TABLE reminders ADD COLUMN type_metadata_json TEXT;
      ALTER TABLE reminders ADD COLUMN advance_notice_minutes INTEGER;

      ALTER TABLE reminder_occurrences ADD COLUMN completion_metadata_json TEXT;

      CREATE TABLE scheduled_notifications_v7 (
        id TEXT PRIMARY KEY NOT NULL,
        reminder_id TEXT NOT NULL REFERENCES reminders(id) ON DELETE CASCADE,
        occurrence_id TEXT REFERENCES reminder_occurrences(id) ON DELETE SET NULL,
        schedule_id TEXT REFERENCES reminder_schedules(id) ON DELETE SET NULL,
        device_notification_id TEXT,
        fire_at_utc TEXT NOT NULL,
        kind TEXT NOT NULL DEFAULT 'primary'
          CHECK (kind IN ('primary', 'advance', 'repeat')),
        status TEXT NOT NULL DEFAULT 'scheduled'
          CHECK (status IN ('scheduled', 'cancelled', 'failed')),
        created_at_utc TEXT NOT NULL,
        updated_at_utc TEXT NOT NULL
      );

      INSERT INTO scheduled_notifications_v7 (
        id,
        reminder_id,
        occurrence_id,
        schedule_id,
        device_notification_id,
        fire_at_utc,
        kind,
        status,
        created_at_utc,
        updated_at_utc
      )
      SELECT
        id,
        reminder_id,
        occurrence_id,
        schedule_id,
        device_notification_id,
        fire_at_utc,
        kind,
        status,
        created_at_utc,
        updated_at_utc
      FROM scheduled_notifications;

      DROP TABLE scheduled_notifications;
      ALTER TABLE scheduled_notifications_v7 RENAME TO scheduled_notifications;

      CREATE INDEX IF NOT EXISTS idx_scheduled_notifications_reminder_status
        ON scheduled_notifications (reminder_id, status, fire_at_utc);
      CREATE INDEX IF NOT EXISTS idx_scheduled_notifications_device_id
        ON scheduled_notifications (device_notification_id);
      CREATE INDEX IF NOT EXISTS idx_reminders_type_deleted
        ON reminders (reminder_type, deleted_at_utc);
    `);
  },
};
