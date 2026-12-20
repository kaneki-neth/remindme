export const SCHEDULING_STATUSES = {
  UNSCHEDULED: 'unscheduled',
  SCHEDULED: 'scheduled',
  FAILED: 'failed',
  CANCELLED: 'cancelled',
};

function mapScheduleRow(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    reminderId: row.reminder_id,
    scheduleType: row.schedule_type,
    startsAtUtc: row.starts_at_utc ?? null,
    timezoneId: row.timezone_id,
    endCondition: row.end_condition,
    enabled: Boolean(row.enabled),
    deviceNotificationId: row.device_notification_id ?? null,
    schedulingStatus: row.scheduling_status,
    lastError: row.last_error ?? null,
    createdAtUtc: row.created_at_utc,
    updatedAtUtc: row.updated_at_utc,
  };
}

export async function getSchedulesForReminder(db, reminderId) {
  const rows = await db.getAllAsync(
    `SELECT *
     FROM reminder_schedules
     WHERE reminder_id = ?
     ORDER BY created_at_utc ASC;`,
    [reminderId]
  );
  return rows.map(mapScheduleRow);
}

export async function getPrimaryOneTimeSchedule(db, reminderId) {
  const row = await db.getFirstAsync(
    `SELECT *
     FROM reminder_schedules
     WHERE reminder_id = ? AND schedule_type = 'one_time'
     ORDER BY created_at_utc ASC
     LIMIT 1;`,
    [reminderId]
  );
  return mapScheduleRow(row);
}

export async function insertSchedule(db, schedule) {
  await db.runAsync(
    `INSERT INTO reminder_schedules (
       id,
       reminder_id,
       schedule_type,
       starts_at_utc,
       timezone_id,
       end_condition,
       enabled,
       device_notification_id,
       scheduling_status,
       last_error,
       created_at_utc,
       updated_at_utc
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      schedule.id,
      schedule.reminderId,
      schedule.scheduleType,
      schedule.startsAtUtc,
      schedule.timezoneId,
      schedule.endCondition,
      schedule.enabled ? 1 : 0,
      schedule.deviceNotificationId,
      schedule.schedulingStatus,
      schedule.lastError,
      schedule.createdAtUtc,
      schedule.updatedAtUtc,
    ]
  );

  return getPrimaryOneTimeSchedule(db, schedule.reminderId);
}

export async function updateSchedule(db, id, fields) {
  await db.runAsync(
    `UPDATE reminder_schedules
     SET
       starts_at_utc = ?,
       timezone_id = ?,
       enabled = ?,
       device_notification_id = ?,
       scheduling_status = ?,
       last_error = ?,
       updated_at_utc = ?
     WHERE id = ?;`,
    [
      fields.startsAtUtc,
      fields.timezoneId,
      fields.enabled ? 1 : 0,
      fields.deviceNotificationId,
      fields.schedulingStatus,
      fields.lastError,
      fields.updatedAtUtc,
      id,
    ]
  );

  const row = await db.getFirstAsync(
    'SELECT * FROM reminder_schedules WHERE id = ?;',
    [id]
  );
  return mapScheduleRow(row);
}
