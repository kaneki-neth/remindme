import { runMigrations } from '../../src/database/migrator';

function createMockDb(initialAppliedVersions = []) {
  const applied = new Map(
    initialAppliedVersions.map((version) => [version, { version, name: `v${version}` }])
  );
  const executedSql = [];

  const createExecutor = (stagingApplied) => ({
    execAsync: jest.fn(async (sql) => {
      executedSql.push(sql.trim());
    }),
    runAsync: jest.fn(async (sql, params = []) => {
      executedSql.push(sql.trim());
      if (sql.includes('INSERT INTO schema_migrations')) {
        const [version, name, appliedAtUtc] = params;
        stagingApplied.set(version, { version, name, appliedAtUtc });
      }
      return { changes: 1, lastInsertRowId: 1 };
    }),
    getAllAsync: jest.fn(async (sql) => {
      if (sql.includes('FROM schema_migrations')) {
        return Array.from(stagingApplied.values())
          .sort((a, b) => a.version - b.version)
          .map(({ version }) => ({ version }));
      }
      return [];
    }),
  });

  const db = createExecutor(applied);

  db.withExclusiveTransactionAsync = jest.fn(async (task) => {
    const snapshot = new Map(applied);
    const txn = createExecutor(snapshot);
    await task(txn);
    applied.clear();
    for (const [k, v] of snapshot.entries()) {
      applied.set(k, v);
    }
  });

  return { db, applied, executedSql };
}

describe('runMigrations', () => {
  test('applies pending migrations in order and records versions', async () => {
    const { db, applied } = createMockDb();
    const order = [];

    const migrations = [
      {
        version: 1,
        name: '001_first',
        up: async (txn) => {
          order.push(1);
          await txn.execAsync('CREATE TABLE first (id TEXT PRIMARY KEY);');
        },
      },
      {
        version: 2,
        name: '002_second',
        up: async (txn) => {
          order.push(2);
          await txn.execAsync('CREATE TABLE second (id TEXT PRIMARY KEY);');
        },
      },
    ];

    const result = await runMigrations(db, migrations);

    expect(order).toEqual([1, 2]);
    expect(result).toEqual({ appliedVersions: [1, 2], currentVersion: 2 });
    expect(Array.from(applied.keys())).toEqual([1, 2]);
    expect(db.withExclusiveTransactionAsync).toHaveBeenCalledTimes(2);
  });

  test('skips migrations that were already applied', async () => {
    const { db } = createMockDb([1]);
    const up1 = jest.fn();
    const up2 = jest.fn();

    const migrations = [
      { version: 1, name: '001_first', up: up1 },
      { version: 2, name: '002_second', up: up2 },
    ];

    const result = await runMigrations(db, migrations);

    expect(up1).not.toHaveBeenCalled();
    expect(up2).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ appliedVersions: [2], currentVersion: 2 });
  });

  test('rolls back and does not record version when a migration fails', async () => {
    const { db, applied } = createMockDb();

    const migrations = [
      {
        version: 1,
        name: '001_broken',
        up: async () => {
          throw new Error('Syntax error in migration');
        },
      },
    ];

    await expect(runMigrations(db, migrations)).rejects.toThrow('Syntax error in migration');
    expect(applied.size).toBe(0);
  });

  test('rejects duplicate or out-of-order migration versions', async () => {
    const { db } = createMockDb();

    const duplicateMigrations = [
      { version: 1, name: '001_a', up: async () => {} },
      { version: 1, name: '001_b', up: async () => {} },
    ];

    await expect(runMigrations(db, duplicateMigrations)).rejects.toThrow(
      /strictly ascending/i
    );
  });
});
