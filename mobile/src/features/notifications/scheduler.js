import { buildNotificationContent } from '../../domain/notifications/content';
import { REMINDER_STATUSES } from '../../domain/reminders/constants';
import { getMeta, setMeta } from '../../repositories/appMetaRepository';
import {
  NOTIFICATION_EVENT_TYPES,
  recordNotificationEvent,
} from '../../repositories/notificationEventRepository';
import {
  getPrimaryOneTimeSchedule,
  getSchedulesForReminder,
  insertSchedule,
  SCHEDULING_STATUSES,
  updateSchedule,
} from '../../repositories/scheduleRepository';
import { expoNotificationAdapter } from '../../services/notifications/expoNotificationAdapter';
import { generateUuid } from '../../utils/uuid';

export const SHOW_DETAILS_META_KEY = 'notification_show_details';

export async function getNotificationShowDetailsPreference(db) {
  const record = await getMeta(db, SHOW_DETAILS_META_KEY);
  return record?.value === 'true';
}

export async function setNotificationShowDetailsPreference(db, showDetails) {
  await setMeta(db, SHOW_DETAILS_META_KEY, showDetails ? 'true' : 'false');
  return Boolean(showDetails);
}

async function upsertOneTimeSchedule(db, reminder, existingSchedule, fields) {
  const nowUtc = new Date().toISOString();

  if (existingSchedule) {
    return updateSchedule(db, existingSchedule.id, {
      startsAtUtc: reminder.dueAtUtc,
      timezoneId: reminder.timezoneId,
      enabled: fields.enabled,
      deviceNotificationId: fields.deviceNotificationId,
      schedulingStatus: fields.schedulingStatus,
      lastError: fields.lastError,
      updatedAtUtc: nowUtc,
    });
  }

  return insertSchedule(db, {
    id: generateUuid(),
    reminderId: reminder.id,
    scheduleType: 'one_time',
    startsAtUtc: reminder.dueAtUtc,
    timezoneId: reminder.timezoneId,
    endCondition: 'none',
    enabled: fields.enabled,
    deviceNotificationId: fields.deviceNotificationId,
    schedulingStatus: fields.schedulingStatus,
    lastError: fields.lastError,
    createdAtUtc: nowUtc,
    updatedAtUtc: nowUtc,
  });
}

async function logEvent(db, { reminderId, scheduleId, deviceNotificationId, eventType, details }) {
  await recordNotificationEvent(db, {
    id: generateUuid(),
    reminderId,
    scheduleId: scheduleId ?? null,
    deviceNotificationId: deviceNotificationId ?? null,
    eventType,
    occurredAtUtc: new Date().toISOString(),
    details: details ?? null,
  });
}

/**
 * Cancels any pending OS notifications associated with a reminder and marks
 * its schedules as cancelled.
 */
export async function cancelSchedulesForReminder(
  db,
  reminderId,
  adapter = expoNotificationAdapter,
  reason = 'Reminder updated or removed.'
) {
  const schedules = await getSchedulesForReminder(db, reminderId);
  const nowUtc = new Date().toISOString();

  for (const schedule of schedules) {
    const previousDeviceId = schedule.deviceNotificationId;

    if (previousDeviceId) {
      try {
        await adapter.cancel(previousDeviceId);
      } catch {
        // Best-effort cancellation; still mark obsolete schedule cancelled locally.
      }
    }

    if (
      previousDeviceId ||
      schedule.schedulingStatus === SCHEDULING_STATUSES.SCHEDULED ||
      schedule.schedulingStatus === SCHEDULING_STATUSES.FAILED
    ) {
      await updateSchedule(db, schedule.id, {
        startsAtUtc: schedule.startsAtUtc,
        timezoneId: schedule.timezoneId,
        enabled: false,
        deviceNotificationId: null,
        schedulingStatus: SCHEDULING_STATUSES.CANCELLED,
        lastError: null,
        updatedAtUtc: nowUtc,
      });

      await logEvent(db, {
        reminderId,
        scheduleId: schedule.id,
        deviceNotificationId: previousDeviceId,
        eventType: NOTIFICATION_EVENT_TYPES.CANCELLED,
        details: reason,
      });
    }
  }
}

/**
 * Synchronizes a reminder's one-time local notification with the OS scheduler.
 * Never throws away a saved reminder if notification permission is denied or
 * scheduling fails — instead records the status and reason in SQLite.
 */
export async function syncOneTimeScheduleForReminder(
  db,
  reminder,
  adapter = expoNotificationAdapter,
  { now = new Date() } = {}
) {
  const existingSchedule = await getPrimaryOneTimeSchedule(db, reminder.id);

  // Always cancel any previously scheduled OS notification before rescheduling.
  if (existingSchedule?.deviceNotificationId) {
    try {
      await adapter.cancel(existingSchedule.deviceNotificationId);
      await logEvent(db, {
        reminderId: reminder.id,
        scheduleId: existingSchedule.id,
        deviceNotificationId: existingSchedule.deviceNotificationId,
        eventType: NOTIFICATION_EVENT_TYPES.CANCELLED,
        details: 'Replaced obsolete notification schedule.',
      });
    } catch {
      // Continue reconciliation even if OS already cleared the old ID.
    }
  }

  // Non-active reminders or reminders without a due date should not stay scheduled.
  if (reminder.status !== REMINDER_STATUSES.ACTIVE || !reminder.dueAtUtc) {
    if (!existingSchedule) {
      return null;
    }
    return upsertOneTimeSchedule(db, reminder, existingSchedule, {
      enabled: false,
      deviceNotificationId: null,
      schedulingStatus: SCHEDULING_STATUSES.CANCELLED,
      lastError: null,
    });
  }

  const triggerDate = new Date(reminder.dueAtUtc);
  if (Number.isNaN(triggerDate.getTime()) || triggerDate.getTime() <= now.getTime()) {
    return upsertOneTimeSchedule(db, reminder, existingSchedule, {
      enabled: false,
      deviceNotificationId: null,
      schedulingStatus: SCHEDULING_STATUSES.UNSCHEDULED,
      lastError: 'Due time is in the past.',
    });
  }

  let permission;
  try {
    permission = await adapter.getPermissionStatus();
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to check notification permission.';
    const failedSchedule = await upsertOneTimeSchedule(db, reminder, existingSchedule, {
      enabled: true,
      deviceNotificationId: null,
      schedulingStatus: SCHEDULING_STATUSES.FAILED,
      lastError: message,
    });
    await logEvent(db, {
      reminderId: reminder.id,
      scheduleId: failedSchedule?.id,
      eventType: NOTIFICATION_EVENT_TYPES.SCHEDULING_FAILED,
      details: message,
    });
    return failedSchedule;
  }

  if (!permission.granted) {
    const message =
      permission.status === 'denied'
        ? 'Notification permission is denied. Enable it in system settings.'
        : 'Notification permission has not been granted yet.';
    const failedSchedule = await upsertOneTimeSchedule(db, reminder, existingSchedule, {
      enabled: true,
      deviceNotificationId: null,
      schedulingStatus: SCHEDULING_STATUSES.FAILED,
      lastError: message,
    });
    await logEvent(db, {
      reminderId: reminder.id,
      scheduleId: failedSchedule?.id,
      eventType: NOTIFICATION_EVENT_TYPES.SCHEDULING_FAILED,
      details: message,
    });
    return failedSchedule;
  }

  const showDetails = await getNotificationShowDetailsPreference(db);
  const content = buildNotificationContent(reminder, { showDetails });

  try {
    const { deviceNotificationId } = await adapter.scheduleOneTime({
      triggerDate,
      title: content.title,
      body: content.body,
      data: content.data,
    });

    const scheduled = await upsertOneTimeSchedule(db, reminder, existingSchedule, {
      enabled: true,
      deviceNotificationId,
      schedulingStatus: SCHEDULING_STATUSES.SCHEDULED,
      lastError: null,
    });

    await logEvent(db, {
      reminderId: reminder.id,
      scheduleId: scheduled?.id,
      deviceNotificationId,
      eventType: NOTIFICATION_EVENT_TYPES.SCHEDULED,
      details: `Scheduled for ${reminder.dueAtUtc}`,
    });

    return scheduled;
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to schedule local notification.';
    const failedSchedule = await upsertOneTimeSchedule(db, reminder, existingSchedule, {
      enabled: true,
      deviceNotificationId: null,
      schedulingStatus: SCHEDULING_STATUSES.FAILED,
      lastError: message,
    });

    await logEvent(db, {
      reminderId: reminder.id,
      scheduleId: failedSchedule?.id,
      eventType: NOTIFICATION_EVENT_TYPES.SCHEDULING_FAILED,
      details: message,
    });

    return failedSchedule;
  }
}
