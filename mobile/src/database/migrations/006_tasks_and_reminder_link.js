export const migration006 = {
  version: 6,
  name: '006_tasks_and_reminder_link',
  async up(db) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        status TEXT NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled', 'archived')),
        priority TEXT NOT NULL DEFAULT 'normal'
          CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
        category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
        due_at_utc TEXT,
        completed_at_utc TEXT,
        created_at_utc TEXT NOT NULL,
        updated_at_utc TEXT NOT NULL,
        deleted_at_utc TEXT
      );

      ALTER TABLE reminders ADD COLUMN task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL;

      CREATE INDEX IF NOT EXISTS idx_tasks_status_due
        ON tasks (status, deleted_at_utc, due_at_utc);
      CREATE INDEX IF NOT EXISTS idx_tasks_category
        ON tasks (category_id);
      CREATE INDEX IF NOT EXISTS idx_reminders_task_id
        ON reminders (task_id);
    `);
  },
};
