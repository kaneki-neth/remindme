import { getAllMeta, getMeta, setMeta } from '../../src/repositories/appMetaRepository';

function createInMemoryMetaDb() {
  const rows = new Map();

  return {
    getFirstAsync: jest.fn(async (_sql, [key]) => {
      return rows.get(key) ?? null;
    }),
    getAllAsync: jest.fn(async () => {
      return Array.from(rows.values()).sort((a, b) => a.key.localeCompare(b.key));
    }),
    runAsync: jest.fn(async (_sql, [key, value, updatedAtUtc]) => {
      rows.set(key, {
        key,
        value,
        updated_at_utc: updatedAtUtc,
      });
      return { changes: 1, lastInsertRowId: 1 };
    }),
  };
}

describe('appMetaRepository', () => {
  test('writes and reads back a metadata record', async () => {
    const db = createInMemoryMetaDb();

    const written = await setMeta(db, 'foundation_smoke_test', 'abc-123');
    const loaded = await getMeta(db, 'foundation_smoke_test');

    expect(loaded).toEqual(written);
    expect(loaded.key).toBe('foundation_smoke_test');
    expect(loaded.value).toBe('abc-123');
    expect(typeof loaded.updatedAtUtc).toBe('string');
  });

  test('returns null for missing keys', async () => {
    const db = createInMemoryMetaDb();
    await expect(getMeta(db, 'missing_key')).resolves.toBeNull();
  });

  test('lists all records sorted by key', async () => {
    const db = createInMemoryMetaDb();
    await setMeta(db, 'z_key', 'last');
    await setMeta(db, 'a_key', 'first');

    const all = await getAllMeta(db);
    expect(all.map((item) => item.key)).toEqual(['a_key', 'z_key']);
  });

  test('rejects invalid keys', async () => {
    const db = createInMemoryMetaDb();
    await expect(setMeta(db, '', 'value')).rejects.toThrow(/non-empty string/i);
  });
});
