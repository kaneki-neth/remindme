import {
  createCategory,
  deleteCategory,
  listCategoriesWithCounts,
  updateCategory,
} from '../../src/repositories/categoryRepository';

function createInMemoryCategoryDb() {
  const categories = new Map([
    [
      'cat-personal',
      {
        id: 'cat-personal',
        name: 'Personal',
        icon: 'person',
        is_default: 1,
        created_at_utc: '2026-12-01T00:00:00.000Z',
        updated_at_utc: '2026-12-01T00:00:00.000Z',
      },
    ],
  ]);
  const reminders = [
    { id: 'r1', category_id: 'cat-personal', deleted_at_utc: null },
  ];
  const tasks = [];

  return {
    _reminders: reminders,
    runAsync: jest.fn(async (sql, params = []) => {
      if (sql.includes('INSERT INTO categories')) {
        const [id, name, icon, createdAt, updatedAt] = params;
        categories.set(id, {
          id,
          name,
          icon,
          is_default: 0,
          created_at_utc: createdAt,
          updated_at_utc: updatedAt,
        });
        return { changes: 1 };
      }
      if (sql.includes('UPDATE categories')) {
        const [name, icon, updatedAt, id] = params;
        const row = categories.get(id);
        if (row) {
          row.name = name;
          row.icon = icon;
          row.updated_at_utc = updatedAt;
        }
        return { changes: row ? 1 : 0 };
      }
      if (sql.includes('UPDATE reminders SET category_id = NULL')) {
        const [, id] = params;
        for (const r of reminders) {
          if (r.category_id === id) r.category_id = null;
        }
        return { changes: 1 };
      }
      if (sql.includes('UPDATE tasks SET category_id = NULL')) {
        const [, id] = params;
        for (const t of tasks) {
          if (t.category_id === id) t.category_id = null;
        }
        return { changes: 0 };
      }
      if (sql.includes('DELETE FROM categories')) {
        const [id] = params;
        categories.delete(id);
        return { changes: 1 };
      }
      return { changes: 0 };
    }),
    getFirstAsync: jest.fn(async (sql, params = []) => {
      if (sql.includes('FROM categories')) {
        return categories.get(params[0]) ?? null;
      }
      return null;
    }),
    getAllAsync: jest.fn(async () =>
      Array.from(categories.values()).map((c) => ({
        ...c,
        reminder_count: reminders.filter(
          (r) => r.category_id === c.id && r.deleted_at_utc === null
        ).length,
      }))
    ),
  };
}

describe('categoryRepository CRUD', () => {
  test('creates, lists with counts, updates, and deletes custom categories', async () => {
    const db = createInMemoryCategoryDb();

    const created = await createCategory(db, { name: 'Errands', icon: 'shopping_bag' });
    expect(created.name).toBe('Errands');
    expect(created.isDefault).toBe(false);

    db._reminders.push({ id: 'r2', category_id: created.id, deleted_at_utc: null });

    const withCounts = await listCategoriesWithCounts(db);
    const errands = withCounts.find((c) => c.id === created.id);
    expect(errands.reminderCount).toBe(1);

    const updated = await updateCategory(db, created.id, { name: 'Quick Errands' });
    expect(updated.name).toBe('Quick Errands');

    await deleteCategory(db, created.id);
    expect(db._reminders.find((r) => r.id === 'r2').category_id).toBeNull();
  });

  test('prevents deleting built-in default categories', async () => {
    const db = createInMemoryCategoryDb();
    await expect(deleteCategory(db, 'cat-personal')).rejects.toThrow(
      'Built-in default categories cannot be deleted.'
    );
  });

  test('validates empty category name', async () => {
    const db = createInMemoryCategoryDb();
    await expect(createCategory(db, { name: '   ' })).rejects.toThrow(
      'Category name is required.'
    );
  });
});
