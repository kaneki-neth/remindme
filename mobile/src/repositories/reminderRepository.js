import { REMINDER_STATUSES } from '../domain/reminders/constants';
import { REMINDER_TYPES } from '../domain/reminders/types';

const REMINDER_SELECT_SQL = `
  SELECT
    r.id,
    r.title,
    r.description,
    r.status,
    r.priority,
    r.reminder_type,
    r.type_metadata_json,
    r.advance_notice_minutes,
    r.category_id,
    c.name AS category_name,
    r.task_id,
    t.title AS task_title,
    r.due_at_utc,
    r.timezone_id,
    r.created_at_utc,
    r.updated_at_utc,
    r.deleted_at_utc
  FROM reminders r
  LEFT JOIN categories c ON c.id = r.category_id
  LEFT JOIN tasks t ON t.id = r.task_id AND t.deleted_at_utc IS NULL
`;

function parseTypeMetadata(raw) {
  if (!raw || typeof raw !== 'string') {
    return null;
  }
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function mapReminderRow(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    title: row.title,
    description: row.description ?? null,
    status: row.status,
    priority: row.priority,
    reminderType: row.reminder_type ?? REMINDER_TYPES.GENERAL,
    typeMetadata: parseTypeMetadata(row.type_metadata_json),
    advanceNoticeMinutes:
      row.advance_notice_minutes !== null && row.advance_notice_minutes !== undefined
        ? Number(row.advance_notice_minutes)
        : null,
    categoryId: row.category_id ?? null,
    categoryName: row.category_name ?? null,
    taskId: row.task_id ?? null,
    taskTitle: row.task_title ?? null,
    dueAtUtc: row.due_at_utc ?? null,
    timezoneId: row.timezone_id,
    createdAtUtc: row.created_at_utc,
    updatedAtUtc: row.updated_at_utc,
    deletedAtUtc: row.deleted_at_utc ?? null,
  };
}

export async function listReminders(db, { status = REMINDER_STATUSES.ACTIVE } = {}) {
  const params = [];
  let whereClause = 'WHERE r.deleted_at_utc IS NULL';

  if (status) {
    whereClause += ' AND r.status = ?';
    params.push(status);
  }

  const rows = await db.getAllAsync(
    `${REMINDER_SELECT_SQL}
     ${whereClause}
     ORDER BY
       CASE WHEN r.due_at_utc IS NULL THEN 1 ELSE 0 END ASC,
       r.due_at_utc ASC,
       r.created_at_utc DESC;`,
    params
  );

  return rows.map(mapReminderRow);
}

export async function listRemindersByTaskId(db, taskId) {
  const rows = await db.getAllAsync(
    `${REMINDER_SELECT_SQL}
     WHERE r.deleted_at_utc IS NULL AND r.task_id = ?
     ORDER BY
       CASE WHEN r.due_at_utc IS NULL THEN 1 ELSE 0 END ASC,
       r.due_at_utc ASC,
       r.created_at_utc DESC;`,
    [taskId]
  );

  return rows.map(mapReminderRow);
}

export async function unlinkRemindersForTask(db, taskId, updatedAtUtc) {
  await db.runAsync(
    `UPDATE reminders
     SET task_id = NULL, updated_at_utc = ?
     WHERE task_id = ? AND deleted_at_utc IS NULL;`,
    [updatedAtUtc, taskId]
  );
}

export async function getReminderById(db, id, { includeDeleted = false } = {}) {
  const deletedFilter = includeDeleted ? '' : ' AND r.deleted_at_utc IS NULL';
  const row = await db.getFirstAsync(
    `${REMINDER_SELECT_SQL}
     WHERE r.id = ?${deletedFilter};`,
    [id]
  );

  return mapReminderRow(row);
}

export async function insertReminder(db, reminder) {
  const typeMetadataJson =
    reminder.typeMetadata && typeof reminder.typeMetadata === 'object'
      ? JSON.stringify(reminder.typeMetadata)
      : null;

  await db.runAsync(
    `INSERT INTO reminders (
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
       deleted_at_utc
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL);`,
    [
      reminder.id,
      reminder.title,
      reminder.description,
      reminder.status,
      reminder.priority,
      reminder.reminderType ?? REMINDER_TYPES.GENERAL,
      typeMetadataJson,
      reminder.advanceNoticeMinutes ?? null,
      reminder.categoryId,
      reminder.taskId ?? null,
      reminder.dueAtUtc,
      reminder.timezoneId,
      reminder.createdAtUtc,
      reminder.updatedAtUtc,
    ]
  );

  return getReminderById(db, reminder.id);
}

export async function updateReminderRecord(db, id, fields) {
  const typeMetadataJson =
    fields.typeMetadata && typeof fields.typeMetadata === 'object'
      ? JSON.stringify(fields.typeMetadata)
      : null;

  const result = await db.runAsync(
    `UPDATE reminders
     SET
       title = ?,
       description = ?,
       priority = ?,
       reminder_type = ?,
       type_metadata_json = ?,
       advance_notice_minutes = ?,
       category_id = ?,
       task_id = ?,
       due_at_utc = ?,
       timezone_id = ?,
       updated_at_utc = ?
     WHERE id = ? AND deleted_at_utc IS NULL;`,
    [
      fields.title,
      fields.description,
      fields.priority,
      fields.reminderType ?? REMINDER_TYPES.GENERAL,
      typeMetadataJson,
      fields.advanceNoticeMinutes ?? null,
      fields.categoryId,
      fields.taskId ?? null,
      fields.dueAtUtc,
      fields.timezoneId,
      fields.updatedAtUtc,
      id,
    ]
  );

  if (!result || result.changes === 0) {
    return null;
  }

  return getReminderById(db, id);
}

export async function updateReminderStatus(db, id, status, updatedAtUtc) {
  const result = await db.runAsync(
    `UPDATE reminders
     SET status = ?, updated_at_utc = ?
     WHERE id = ? AND deleted_at_utc IS NULL;`,
    [status, updatedAtUtc, id]
  );

  if (!result || result.changes === 0) {
    return null;
  }

  return getReminderById(db, id);
}

export async function updateReminderDueAt(db, id, dueAtUtc, updatedAtUtc) {
  const result = await db.runAsync(
    `UPDATE reminders
     SET due_at_utc = ?, updated_at_utc = ?
     WHERE id = ? AND deleted_at_utc IS NULL;`,
    [dueAtUtc, updatedAtUtc, id]
  );

  if (!result || result.changes === 0) {
    return null;
  }

  return getReminderById(db, id);
}

export async function softDeleteReminder(db, id, deletedAtUtc) {
  const result = await db.runAsync(
    `UPDATE reminders
     SET deleted_at_utc = ?, updated_at_utc = ?
     WHERE id = ? AND deleted_at_utc IS NULL;`,
    [deletedAtUtc, deletedAtUtc, id]
  );

  return Boolean(result && result.changes > 0);
}
