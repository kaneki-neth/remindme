export const SNOOZE_STATUSES = {
  ACTIVE: 'active',
  TRIGGERED: 'triggered',
  CANCELLED: 'cancelled',
};

function mapSnoozeRow(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    reminderId: row.reminder_id,
    occurrenceId: row.occurrence_id ?? null,
    originalNotificationId: row.original_notification_id ?? null,
    deviceNotificationId: row.device_notification_id ?? null,
    snoozedUntilUtc: row.snoozed_until_utc,
    status: row.status,
    createdAtUtc: row.created_at_utc,
    updatedAtUtc: row.updated_at_utc,
  };
}

export async function getActiveSnoozesForReminder(db, reminderId) {
  const rows = await db.getAllAsync(
    `SELECT *
     FROM snooze_records
     WHERE reminder_id = ? AND status = ?
     ORDER BY created_at_utc DESC;`,
    [reminderId, SNOOZE_STATUSES.ACTIVE]
  );
  return rows.map(mapSnoozeRow);
}

export async function getLatestActiveSnooze(db, reminderId) {
  const row = await db.getFirstAsync(
    `SELECT *
     FROM snooze_records
     WHERE reminder_id = ? AND status = ?
     ORDER BY created_at_utc DESC
     LIMIT 1;`,
    [reminderId, SNOOZE_STATUSES.ACTIVE]
  );
  return mapSnoozeRow(row);
}

export async function insertSnoozeRecord(db, record) {
  await db.runAsync(
    `INSERT INTO snooze_records (
       id,
       reminder_id,
       occurrence_id,
       original_notification_id,
       device_notification_id,
       snoozed_until_utc,
       status,
       created_at_utc,
       updated_at_utc
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      record.id,
      record.reminderId,
      record.occurrenceId ?? null,
      record.originalNotificationId ?? null,
      record.deviceNotificationId ?? null,
      record.snoozedUntilUtc,
      record.status ?? SNOOZE_STATUSES.ACTIVE,
      record.createdAtUtc,
      record.updatedAtUtc,
    ]
  );

  const row = await db.getFirstAsync(
    'SELECT * FROM snooze_records WHERE id = ?;',
    [record.id]
  );
  return mapSnoozeRow(row);
}

export async function updateSnoozeStatus(db, id, status, updatedAtUtc) {
  await db.runAsync(
    `UPDATE snooze_records
     SET status = ?, updated_at_utc = ?
     WHERE id = ?;`,
    [status, updatedAtUtc, id]
  );

  const row = await db.getFirstAsync(
    'SELECT * FROM snooze_records WHERE id = ?;',
    [id]
  );
  return mapSnoozeRow(row);
}
