import * as SQLite from 'expo-sqlite';
import { runMigrations } from './migrator';

export const DATABASE_NAME = 'remindme.db';

let databaseInstance = null;
let initializationPromise = null;
let lastMigrationResult = null;

/**
 * Opens the local SQLite database, enables foreign keys and WAL mode,
 * and applies any pending migrations. Safe to call multiple times.
 */
export async function initializeDatabase() {
  if (databaseInstance) {
    return { db: databaseInstance, migrationResult: lastMigrationResult };
  }

  if (!initializationPromise) {
    initializationPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
      await db.execAsync('PRAGMA foreign_keys = ON;');
      await db.execAsync('PRAGMA journal_mode = WAL;');

      const migrationResult = await runMigrations(db);
      databaseInstance = db;
      lastMigrationResult = migrationResult;

      return { db, migrationResult };
    })().catch((error) => {
      initializationPromise = null;
      throw error;
    });
  }

  return initializationPromise;
}

/**
 * Returns the initialized SQLite database instance.
 */
export function getDatabase() {
  if (!databaseInstance) {
    throw new Error('Database has not been initialized. Call initializeDatabase() first.');
  }
  return databaseInstance;
}

/**
 * Closes the active database connection and resets singleton state.
 */
export async function closeDatabase() {
  if (databaseInstance) {
    await databaseInstance.closeAsync();
    databaseInstance = null;
    initializationPromise = null;
    lastMigrationResult = null;
  }
}
