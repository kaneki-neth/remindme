import { MIGRATIONS } from './migrations';

const CREATE_SCHEMA_MIGRATIONS_SQL = `
  CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    applied_at_utc TEXT NOT NULL
  );
`;

function validateMigrations(migrations) {
  if (!Array.isArray(migrations)) {
    throw new Error('Migrations must be an array.');
  }

  let previousVersion = 0;
  for (const migration of migrations) {
    if (!Number.isInteger(migration.version) || migration.version <= 0) {
      throw new Error(`Invalid migration version: ${migration.version}`);
    }
    if (migration.version <= previousVersion) {
      throw new Error(
        `Migrations must be strictly ascending. Version ${migration.version} follows ${previousVersion}.`
      );
    }
    if (!migration.name || typeof migration.up !== 'function') {
      throw new Error(`Migration ${migration.version} must define name and up(db).`);
    }
    previousVersion = migration.version;
  }
}

/**
 * Runs all pending SQLite migrations in ascending version order.
 * Each migration executes inside an exclusive transaction so partial
 * schema changes are rolled back on failure.
 */
export async function runMigrations(db, migrations = MIGRATIONS) {
  validateMigrations(migrations);

  await db.execAsync(CREATE_SCHEMA_MIGRATIONS_SQL);

  const appliedRows = await db.getAllAsync(
    'SELECT version FROM schema_migrations ORDER BY version ASC;'
  );
  const appliedSet = new Set(appliedRows.map((row) => row.version));

  const appliedVersions = [];

  for (const migration of migrations) {
    if (appliedSet.has(migration.version)) {
      continue;
    }

    const appliedAtUtc = new Date().toISOString();

    await db.withExclusiveTransactionAsync(async (txn) => {
      await migration.up(txn);
      await txn.runAsync(
        'INSERT INTO schema_migrations (version, name, applied_at_utc) VALUES (?, ?, ?);',
        [migration.version, migration.name, appliedAtUtc]
      );
    });

    appliedVersions.push(migration.version);
    appliedSet.add(migration.version);
  }

  const allVersions = Array.from(appliedSet);
  const currentVersion = allVersions.length > 0 ? Math.max(...allVersions) : 0;

  return {
    appliedVersions,
    currentVersion,
  };
}
