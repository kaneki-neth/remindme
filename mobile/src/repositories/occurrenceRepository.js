import { OCCURRENCE_STATUSES } from '../domain/reminders/occurrenceState';

function mapOccurrenceRow(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    reminderId: row.reminder_id,
    scheduledForUtc: row.scheduled_for_utc ?? null,
    timezoneId: row.timezone_id,
    status: row.status,
    acknowledgedAtUtc: row.acknowledged_at_utc ?? null,
    completedAtUtc: row.completed_at_utc ?? null,
    createdAtUtc: row.created_at_utc,
    updatedAtUtc: row.updated_at_utc,
  };
}

export async function getLatestOccurrenceForReminder(db, reminderId) {
  const row = await db.getFirstAsync(
    `SELECT *
     FROM reminder_occurrences
     WHERE reminder_id = ?
     ORDER BY created_at_utc DESC
     LIMIT 1;`,
    [reminderId]
  );
  return mapOccurrenceRow(row);
}

export async function listOccurrencesForReminder(db, reminderId, { limit = 20 } = {}) {
  const rows = await db.getAllAsync(
    `SELECT *
     FROM reminder_occurrences
     WHERE reminder_id = ?
     ORDER BY created_at_utc DESC
     LIMIT ?;`,
    [reminderId, limit]
  );
  return rows.map(mapOccurrenceRow);
}

export async function countOccurrencesForReminder(db, reminderId) {
  const row = await db.getFirstAsync(
    `SELECT COUNT(*) AS total
     FROM reminder_occurrences
     WHERE reminder_id = ?;`,
    [reminderId]
  );
  return Number(row?.total ?? 0);
}

export async function insertOccurrence(db, occurrence) {
  await db.runAsync(
    `INSERT INTO reminder_occurrences (
       id,
       reminder_id,
       scheduled_for_utc,
       timezone_id,
       status,
       acknowledged_at_utc,
       completed_at_utc,
       created_at_utc,
       updated_at_utc
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      occurrence.id,
      occurrence.reminderId,
      occurrence.scheduledForUtc ?? null,
      occurrence.timezoneId,
      occurrence.status ?? OCCURRENCE_STATUSES.PENDING,
      occurrence.acknowledgedAtUtc ?? null,
      occurrence.completedAtUtc ?? null,
      occurrence.createdAtUtc,
      occurrence.updatedAtUtc,
    ]
  );

  const row = await db.getFirstAsync(
    'SELECT * FROM reminder_occurrences WHERE id = ?;',
    [occurrence.id]
  );
  return mapOccurrenceRow(row);
}

export async function updateOccurrence(db, id, fields) {
  await db.runAsync(
    `UPDATE reminder_occurrences
     SET
       status = ?,
       acknowledged_at_utc = ?,
       completed_at_utc = ?,
       updated_at_utc = ?
     WHERE id = ?;`,
    [
      fields.status,
      fields.acknowledgedAtUtc ?? null,
      fields.completedAtUtc ?? null,
      fields.updatedAtUtc,
      id,
    ]
  );

  const row = await db.getFirstAsync(
    'SELECT * FROM reminder_occurrences WHERE id = ?;',
    [id]
  );
  return mapOccurrenceRow(row);
}
