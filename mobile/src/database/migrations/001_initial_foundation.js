export const migration001 = {
  version: 1,
  name: '001_initial_foundation',
  async up(db) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS app_meta (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL,
        updated_at_utc TEXT NOT NULL
      );
    `);
  },
};
