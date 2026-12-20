const DEFAULT_CATEGORIES = [
  { id: '00000000-0000-4000-8000-000000000001', name: 'Personal', icon: 'person' },
  { id: '00000000-0000-4000-8000-000000000002', name: 'Work', icon: 'briefcase' },
  { id: '00000000-0000-4000-8000-000000000003', name: 'Finance', icon: 'wallet' },
  { id: '00000000-0000-4000-8000-000000000004', name: 'Health', icon: 'heart' },
  { id: '00000000-0000-4000-8000-000000000005', name: 'Household', icon: 'home' },
  { id: '00000000-0000-4000-8000-000000000006', name: 'Shopping', icon: 'cart' },
  { id: '00000000-0000-4000-8000-000000000007', name: 'Other', icon: 'tag' },
];

export const migration002 = {
  version: 2,
  name: '002_reminders_and_categories',
  async up(db) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS categories (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL UNIQUE,
        icon TEXT,
        is_default INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
        created_at_utc TEXT NOT NULL,
        updated_at_utc TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS reminders (
        id TEXT PRIMARY KEY NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        status TEXT NOT NULL DEFAULT 'active'
          CHECK (status IN ('active', 'completed', 'cancelled', 'archived')),
        priority TEXT NOT NULL DEFAULT 'normal'
          CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
        category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
        due_at_utc TEXT,
        timezone_id TEXT NOT NULL,
        created_at_utc TEXT NOT NULL,
        updated_at_utc TEXT NOT NULL,
        deleted_at_utc TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_reminders_status_deleted
        ON reminders (status, deleted_at_utc);
      CREATE INDEX IF NOT EXISTS idx_reminders_due_at
        ON reminders (due_at_utc);
      CREATE INDEX IF NOT EXISTS idx_reminders_category
        ON reminders (category_id);
    `);

    const nowUtc = new Date().toISOString();
    for (const category of DEFAULT_CATEGORIES) {
      await db.runAsync(
        `INSERT OR IGNORE INTO categories (id, name, icon, is_default, created_at_utc, updated_at_utc)
         VALUES (?, ?, ?, 1, ?, ?);`,
        [category.id, category.name, category.icon, nowUtc, nowUtc]
      );
    }
  },
};
