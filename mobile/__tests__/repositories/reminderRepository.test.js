import { REMINDER_STATUSES } from '../../src/domain/reminders/constants';
import {
  getReminderById,
  insertReminder,
  listReminders,
  softDeleteReminder,
  updateReminderRecord,
  updateReminderStatus,
} from '../../src/repositories/reminderRepository';

function createInMemoryReminderDb() {
  const categories = new Map([
    ['cat-work', { id: 'cat-work', name: 'Work' }],
    ['cat-personal', { id: 'cat-personal', name: 'Personal' }],
  ]);
  const reminders = new Map();

  const hydrate = (row) => {
    if (!row) {
      return null;
    }
    const category = row.category_id ? categories.get(row.category_id) : null;
    return {
      ...row,
      category_name: category ? category.name : null,
    };
  };

  return {
    runAsync: jest.fn(async (sql, params = []) => {
      if (sql.includes('INSERT INTO reminders')) {
        const [
          id,
          title,
          description,
          status,
          priority,
          reminder_type,
          type_metadata_json,
          advance_notice_minutes,
          category_id,
          task_id,
          due_at_utc,
          timezone_id,
          created_at_utc,
          updated_at_utc,
        ] = params;
        reminders.set(id, {
          id,
          title,
          description,
          status,
          priority,
          reminder_type,
          type_metadata_json,
          advance_notice_minutes,
          category_id,
          task_id,
          due_at_utc,
          timezone_id,
          created_at_utc,
          updated_at_utc,
          deleted_at_utc: null,
        });
        return { changes: 1, lastInsertRowId: 1 };
      }

      if (sql.includes('SET deleted_at_utc = ?')) {
        const [deletedAtUtc, updatedAtUtc, id] = params;
        const row = reminders.get(id);
        if (!row || row.deleted_at_utc !== null) {
          return { changes: 0, lastInsertRowId: 0 };
        }
        row.deleted_at_utc = deletedAtUtc;
        row.updated_at_utc = updatedAtUtc;
        return { changes: 1, lastInsertRowId: 0 };
      }

      if (sql.includes('SET status = ?')) {
        const [status, updatedAtUtc, id] = params;
        const row = reminders.get(id);
        if (!row || row.deleted_at_utc !== null) {
          return { changes: 0, lastInsertRowId: 0 };
        }
        row.status = status;
        row.updated_at_utc = updatedAtUtc;
        return { changes: 1, lastInsertRowId: 0 };
      }

      if (sql.includes('UPDATE reminders')) {
        const [
          title,
          description,
          priority,
          reminder_type,
          type_metadata_json,
          advance_notice_minutes,
          category_id,
          task_id,
          due_at_utc,
          timezone_id,
          updated_at_utc,
          id,
        ] = params;
        const row = reminders.get(id);
        if (!row || row.deleted_at_utc !== null) {
          return { changes: 0, lastInsertRowId: 0 };
        }
        Object.assign(row, {
          title,
          description,
          priority,
          reminder_type,
          type_metadata_json,
          advance_notice_minutes,
          category_id,
          task_id,
          due_at_utc,
          timezone_id,
          updated_at_utc,
        });
        return { changes: 1, lastInsertRowId: 0 };
      }

      return { changes: 0, lastInsertRowId: 0 };
    }),

    getFirstAsync: jest.fn(async (sql, [id]) => {
      const row = reminders.get(id);
      if (!row) {
        return null;
      }
      if (sql.includes('r.deleted_at_utc IS NULL') && row.deleted_at_utc !== null) {
        return null;
      }
      return hydrate(row);
    }),

    getAllAsync: jest.fn(async (sql, params = []) => {
      let items = Array.from(reminders.values()).filter(
        (row) => row.deleted_at_utc === null
      );
      if (sql.includes('r.status = ?')) {
        items = items.filter((row) => row.status === params[0]);
      }
      return items.map(hydrate);
    }),
  };
}

describe('reminderRepository', () => {
  const sampleReminder = {
    id: 'rem-1',
    title: 'Submit expense report',
    description: 'Attach receipts',
    status: REMINDER_STATUSES.ACTIVE,
    priority: 'high',
    categoryId: 'cat-work',
    dueAtUtc: '2026-12-22T09:00:00.000Z',
    timezoneId: 'Asia/Manila',
    createdAtUtc: '2026-12-20T10:00:00.000Z',
    updatedAtUtc: '2026-12-20T10:00:00.000Z',
  };

  test('inserts and retrieves a reminder with category name', async () => {
    const db = createInMemoryReminderDb();
    const created = await insertReminder(db, sampleReminder);

    expect(created.id).toBe('rem-1');
    expect(created.title).toBe('Submit expense report');
    expect(created.categoryName).toBe('Work');
  });

  test('updates reminder fields and status', async () => {
    const db = createInMemoryReminderDb();
    await insertReminder(db, sampleReminder);

    const updated = await updateReminderRecord(db, 'rem-1', {
      title: 'Updated title',
      description: null,
      priority: 'urgent',
      categoryId: 'cat-personal',
      dueAtUtc: null,
      timezoneId: 'UTC',
      updatedAtUtc: '2026-12-20T11:00:00.000Z',
    });

    expect(updated.title).toBe('Updated title');
    expect(updated.priority).toBe('urgent');
    expect(updated.categoryName).toBe('Personal');

    const archived = await updateReminderStatus(
      db,
      'rem-1',
      REMINDER_STATUSES.ARCHIVED,
      '2026-12-20T12:00:00.000Z'
    );
    expect(archived.status).toBe(REMINDER_STATUSES.ARCHIVED);

    const activeList = await listReminders(db, { status: REMINDER_STATUSES.ACTIVE });
    const archivedList = await listReminders(db, { status: REMINDER_STATUSES.ARCHIVED });
    expect(activeList).toHaveLength(0);
    expect(archivedList).toHaveLength(1);
  });

  test('soft-deletes reminder and excludes it from standard queries', async () => {
    const db = createInMemoryReminderDb();
    await insertReminder(db, sampleReminder);

    const deleted = await softDeleteReminder(db, 'rem-1', '2026-12-20T13:00:00.000Z');
    expect(deleted).toBe(true);

    await expect(getReminderById(db, 'rem-1')).resolves.toBeNull();
    const tombstone = await getReminderById(db, 'rem-1', { includeDeleted: true });
    expect(tombstone.deletedAtUtc).toBe('2026-12-20T13:00:00.000Z');
  });
});
