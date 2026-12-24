const TASK_SELECT_SQL = `
  SELECT
    t.id,
    t.title,
    t.description,
    t.status,
    t.priority,
    t.category_id,
    c.name AS category_name,
    t.due_at_utc,
    t.completed_at_utc,
    t.created_at_utc,
    t.updated_at_utc,
    t.deleted_at_utc
  FROM tasks t
  LEFT JOIN categories c ON c.id = t.category_id
`;

function mapTaskRow(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    title: row.title,
    description: row.description ?? null,
    status: row.status,
    priority: row.priority,
    categoryId: row.category_id ?? null,
    categoryName: row.category_name ?? null,
    dueAtUtc: row.due_at_utc ?? null,
    completedAtUtc: row.completed_at_utc ?? null,
    createdAtUtc: row.created_at_utc,
    updatedAtUtc: row.updated_at_utc,
    deletedAtUtc: row.deleted_at_utc ?? null,
  };
}

export async function listTasks(db, { status = null, statuses = null } = {}) {
  const params = [];
  let whereClause = 'WHERE t.deleted_at_utc IS NULL';

  if (Array.isArray(statuses) && statuses.length > 0) {
    const placeholders = statuses.map(() => '?').join(', ');
    whereClause += ` AND t.status IN (${placeholders})`;
    params.push(...statuses);
  } else if (status) {
    whereClause += ' AND t.status = ?';
    params.push(status);
  }

  const rows = await db.getAllAsync(
    `${TASK_SELECT_SQL}
     ${whereClause}
     ORDER BY
       CASE WHEN t.due_at_utc IS NULL THEN 1 ELSE 0 END ASC,
       t.due_at_utc ASC,
       t.created_at_utc DESC;`,
    params
  );

  return rows.map(mapTaskRow);
}

export async function getTaskById(db, id, { includeDeleted = false } = {}) {
  const deletedFilter = includeDeleted ? '' : ' AND t.deleted_at_utc IS NULL';
  const row = await db.getFirstAsync(
    `${TASK_SELECT_SQL}
     WHERE t.id = ?${deletedFilter};`,
    [id]
  );

  return mapTaskRow(row);
}

export async function insertTask(db, task) {
  await db.runAsync(
    `INSERT INTO tasks (
       id,
       title,
       description,
       status,
       priority,
       category_id,
       due_at_utc,
       completed_at_utc,
       created_at_utc,
       updated_at_utc,
       deleted_at_utc
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL);`,
    [
      task.id,
      task.title,
      task.description,
      task.status,
      task.priority,
      task.categoryId,
      task.dueAtUtc,
      task.completedAtUtc ?? null,
      task.createdAtUtc,
      task.updatedAtUtc,
    ]
  );

  return getTaskById(db, task.id);
}

export async function updateTaskRecord(db, id, fields) {
  const result = await db.runAsync(
    `UPDATE tasks
     SET
       title = ?,
       description = ?,
       priority = ?,
       category_id = ?,
       due_at_utc = ?,
       updated_at_utc = ?
     WHERE id = ? AND deleted_at_utc IS NULL;`,
    [
      fields.title,
      fields.description,
      fields.priority,
      fields.categoryId,
      fields.dueAtUtc,
      fields.updatedAtUtc,
      id,
    ]
  );

  if (!result || result.changes === 0) {
    return null;
  }

  return getTaskById(db, id);
}

export async function updateTaskStatus(db, id, status, { completedAtUtc = null, updatedAtUtc }) {
  const result = await db.runAsync(
    `UPDATE tasks
     SET status = ?, completed_at_utc = ?, updated_at_utc = ?
     WHERE id = ? AND deleted_at_utc IS NULL;`,
    [status, completedAtUtc, updatedAtUtc, id]
  );

  if (!result || result.changes === 0) {
    return null;
  }

  return getTaskById(db, id);
}

export async function softDeleteTask(db, id, deletedAtUtc) {
  const result = await db.runAsync(
    `UPDATE tasks
     SET deleted_at_utc = ?, updated_at_utc = ?
     WHERE id = ? AND deleted_at_utc IS NULL;`,
    [deletedAtUtc, deletedAtUtc, id]
  );

  return Boolean(result && result.changes > 0);
}
