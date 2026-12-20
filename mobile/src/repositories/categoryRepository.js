function mapCategoryRow(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    icon: row.icon ?? null,
    isDefault: Boolean(row.is_default),
    createdAtUtc: row.created_at_utc,
    updatedAtUtc: row.updated_at_utc,
  };
}

export async function listCategories(db) {
  const rows = await db.getAllAsync(
    `SELECT id, name, icon, is_default, created_at_utc, updated_at_utc
     FROM categories
     ORDER BY CASE WHEN name = 'Other' THEN 1 ELSE 0 END ASC, name ASC;`
  );
  return rows.map(mapCategoryRow);
}

export async function getCategoryById(db, id) {
  const row = await db.getFirstAsync(
    `SELECT id, name, icon, is_default, created_at_utc, updated_at_utc
     FROM categories
     WHERE id = ?;`,
    [id]
  );
  return mapCategoryRow(row);
}
