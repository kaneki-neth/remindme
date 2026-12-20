export const migration004 = {
  version: 4,
  name: '004_occurrences_and_snoozes',
  async up(db) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS reminder_occurrences (
        id TEXT PRIMARY KEY NOT NULL,
        reminder_id TEXT NOT NULL REFERENCES reminders(id) ON DELETE CASCADE,
        scheduled_for_utc TEXT,
        timezone_id TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending', 'acknowledged', 'completed', 'skipped', 'cancelled', 'overdue')),
        acknowledged_at_utc TEXT,
        completed_at_utc TEXT,
        created_at_utc TEXT NOT NULL,
        updated_at_utc TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS snooze_records (
        id TEXT PRIMARY KEY NOT NULL,
        reminder_id TEXT NOT NULL REFERENCES reminders(id) ON DELETE CASCADE,
        occurrence_id TEXT REFERENCES reminder_occurrences(id) ON DELETE SET NULL,
        original_notification_id TEXT,
        device_notification_id TEXT,
        snoozed_until_utc TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active'
          CHECK (status IN ('active', 'triggered', 'cancelled')),
        created_at_utc TEXT NOT NULL,
        updated_at_utc TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_occurrences_reminder
        ON reminder_occurrences (reminder_id, created_at_utc);
      CREATE INDEX IF NOT EXISTS idx_snoozes_reminder_status
        ON snooze_records (reminder_id, status);
    `);
  },
};
