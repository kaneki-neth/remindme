import { generateUuid } from '../utils/uuid';

function mapCategoryRow(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    icon: row.icon ?? null,
    isDefault: Boolean(row.is_default),
    reminderCount:
      row.reminder_count !== undefined ? Number(row.reminder_count) : undefined,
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

export async function listCategoriesWithCounts(db) {
  const rows = await db.getAllAsync(
    `SELECT
       c.id,
       c.name,
       c.icon,
       c.is_default,
       c.created_at_utc,
       c.updated_at_utc,
       COUNT(r.id) AS reminder_count
     FROM categories c
     LEFT JOIN reminders r
       ON r.category_id = c.id AND r.deleted_at_utc IS NULL
     GROUP BY c.id
     ORDER BY CASE WHEN c.name = 'Other' THEN 1 ELSE 0 END ASC, c.name ASC;`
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

export async function createCategory(db, { name, icon = null }, { now = new Date() } = {}) {
  const trimmed = String(name ?? '').trim();
  if (!trimmed) {
    throw new Error('Category name is required.');
  }
  if (trimmed.length > 50) {
    throw new Error('Category name must be 50 characters or fewer.');
  }

  const nowUtc = now.toISOString();
  const id = generateUuid();
  await db.runAsync(
    `INSERT INTO categories (id, name, icon, is_default, created_at_utc, updated_at_utc)
     VALUES (?, ?, ?, 0, ?, ?);`,
    [id, trimmed, icon ?? null, nowUtc, nowUtc]
  );

  return getCategoryById(db, id);
}

export async function updateCategory(db, id, { name, icon }, { now = new Date() } = {}) {
  const existing = await getCategoryById(db, id);
  if (!existing) {
    throw new Error('Category not found.');
  }
  const trimmed = String(name ?? '').trim();
  if (!trimmed) {
    throw new Error('Category name is required.');
  }
  if (trimmed.length > 50) {
    throw new Error('Category name must be 50 characters or fewer.');
  }

  const nowUtc = now.toISOString();
  await db.runAsync(
    `UPDATE categories
     SET name = ?, icon = ?, updated_at_utc = ?
     WHERE id = ?;`,
    [trimmed, icon !== undefined ? icon : existing.icon, nowUtc, id]
  );

  return getCategoryById(db, id);
}

export async function deleteCategory(db, id, { now = new Date() } = {}) {
  const existing = await getCategoryById(db, id);
  if (!existing) {
    throw new Error('Category not found.');
  }
  if (existing.isDefault) {
    throw new Error('Built-in default categories cannot be deleted.');
  }

  const nowUtc = now.toISOString();
  await db.runAsync(
    `UPDATE reminders SET category_id = NULL, updated_at_utc = ? WHERE category_id = ?;`,
    [nowUtc, id]
  );
  await db.runAsync(
    `UPDATE tasks SET category_id = NULL, updated_at_utc = ? WHERE category_id = ?;`,
    [nowUtc, id]
  );
  await db.runAsync(`DELETE FROM categories WHERE id = ?;`, [id]);

  return true;
}
