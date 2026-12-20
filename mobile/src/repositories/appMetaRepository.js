function mapMetaRow(row) {
  if (!row) {
    return null;
  }

  return {
    key: row.key,
    value: row.value,
    updatedAtUtc: row.updated_at_utc,
  };
}

export async function getMeta(db, key) {
  const row = await db.getFirstAsync(
    'SELECT key, value, updated_at_utc FROM app_meta WHERE key = ?;',
    [key]
  );
  return mapMetaRow(row);
}

export async function setMeta(db, key, value) {
  if (!key || typeof key !== 'string') {
    throw new Error('Metadata key must be a non-empty string.');
  }

  const updatedAtUtc = new Date().toISOString();
  const stringValue = String(value);

  await db.runAsync(
    `INSERT INTO app_meta (key, value, updated_at_utc)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value,
       updated_at_utc = excluded.updated_at_utc;`,
    [key, stringValue, updatedAtUtc]
  );

  return {
    key,
    value: stringValue,
    updatedAtUtc,
  };
}

export async function getAllMeta(db) {
  const rows = await db.getAllAsync(
    'SELECT key, value, updated_at_utc FROM app_meta ORDER BY key ASC;'
  );
  return rows.map(mapMetaRow);
}
