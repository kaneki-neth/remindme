export const NOTIFICATION_EVENT_TYPES = {
  PLANNED: 'planned',
  SCHEDULED: 'scheduled',
  SCHEDULING_FAILED: 'scheduling_failed',
  ACTION_RECEIVED: 'action_received',
  ACKNOWLEDGED: 'acknowledged',
  SNOOZED: 'snoozed',
  CANCELLED: 'cancelled',
};

function mapEventRow(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    reminderId: row.reminder_id,
    scheduleId: row.schedule_id ?? null,
    deviceNotificationId: row.device_notification_id ?? null,
    eventType: row.event_type,
    occurredAtUtc: row.occurred_at_utc,
    details: row.details ?? null,
  };
}

export async function recordNotificationEvent(db, event) {
  await db.runAsync(
    `INSERT INTO notification_events (
       id,
       reminder_id,
       schedule_id,
       device_notification_id,
       event_type,
       occurred_at_utc,
       details
     ) VALUES (?, ?, ?, ?, ?, ?, ?);`,
    [
      event.id,
      event.reminderId,
      event.scheduleId ?? null,
      event.deviceNotificationId ?? null,
      event.eventType,
      event.occurredAtUtc,
      event.details ?? null,
    ]
  );

  return event;
}

export async function listEventsForReminder(db, reminderId, { limit = 20 } = {}) {
  const rows = await db.getAllAsync(
    `SELECT *
     FROM notification_events
     WHERE reminder_id = ?
     ORDER BY occurred_at_utc DESC
     LIMIT ?;`,
    [reminderId, limit]
  );
  return rows.map(mapEventRow);
}

export async function listRecentEventsByType(db, eventType, { limit = 5 } = {}) {
  const rows = await db.getAllAsync(
    `SELECT *
     FROM notification_events
     WHERE event_type = ?
     ORDER BY occurred_at_utc DESC
     LIMIT ?;`,
    [eventType, limit]
  );
  return rows.map(mapEventRow);
}
