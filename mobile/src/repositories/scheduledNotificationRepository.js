export const SCHEDULED_NOTIFICATION_KINDS = {
  PRIMARY: 'primary',
  ADVANCE: 'advance',
  REPEAT: 'repeat',
};

export const SCHEDULED_NOTIFICATION_STATUSES = {
  SCHEDULED: 'scheduled',
  CANCELLED: 'cancelled',
  FAILED: 'failed',
};

function mapRow(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    reminderId: row.reminder_id,
    occurrenceId: row.occurrence_id ?? null,
    scheduleId: row.schedule_id ?? null,
    deviceNotificationId: row.device_notification_id ?? null,
    fireAtUtc: row.fire_at_utc,
    kind: row.kind,
    status: row.status,
    createdAtUtc: row.created_at_utc,
    updatedAtUtc: row.updated_at_utc,
  };
}

export async function listScheduledNotifications(db, { status = SCHEDULED_NOTIFICATION_STATUSES.SCHEDULED } = {}) {
  const rows = await db.getAllAsync(
    `SELECT *
     FROM scheduled_notifications
     WHERE status = ?
     ORDER BY fire_at_utc ASC;`,
    [status]
  );
  return rows.map(mapRow);
}

export async function listScheduledNotificationsForReminder(
  db,
  reminderId,
  { status = SCHEDULED_NOTIFICATION_STATUSES.SCHEDULED } = {}
) {
  const rows = await db.getAllAsync(
    `SELECT *
     FROM scheduled_notifications
     WHERE reminder_id = ? AND status = ?
     ORDER BY fire_at_utc ASC;`,
    [reminderId, status]
  );
  return rows.map(mapRow);
}

export async function insertScheduledNotification(db, record) {
  await db.runAsync(
    `INSERT INTO scheduled_notifications (
       id,
       reminder_id,
       occurrence_id,
       schedule_id,
       device_notification_id,
       fire_at_utc,
       kind,
       status,
       created_at_utc,
       updated_at_utc
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      record.id,
      record.reminderId,
      record.occurrenceId ?? null,
      record.scheduleId ?? null,
      record.deviceNotificationId ?? null,
      record.fireAtUtc,
      record.kind ?? SCHEDULED_NOTIFICATION_KINDS.PRIMARY,
      record.status ?? SCHEDULED_NOTIFICATION_STATUSES.SCHEDULED,
      record.createdAtUtc,
      record.updatedAtUtc,
    ]
  );

  const row = await db.getFirstAsync(
    'SELECT * FROM scheduled_notifications WHERE id = ?;',
    [record.id]
  );
  return mapRow(row);
}

export async function updateScheduledNotificationStatus(db, id, status, updatedAtUtc) {
  await db.runAsync(
    `UPDATE scheduled_notifications
     SET status = ?, updated_at_utc = ?
     WHERE id = ?;`,
    [status, updatedAtUtc, id]
  );
}
