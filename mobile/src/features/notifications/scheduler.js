import {
  buildNotificationContent,
  normalizePresentationStyle,
  NOTIFICATION_PRESENTATION_STYLES,
} from '../../domain/notifications/content';
import {
  normalizeSoundMode,
  NOTIFICATION_SOUND_MODES,
} from '../../domain/notifications/sound';
import { REPEAT_END_CONDITIONS } from '../../domain/recurrence/constants';
import { REMINDER_STATUSES } from '../../domain/reminders/constants';
import { getMeta, setMeta } from '../../repositories/appMetaRepository';
import {
  NOTIFICATION_EVENT_TYPES,
  recordNotificationEvent,
} from '../../repositories/notificationEventRepository';
import {
  getPrimaryOneTimeSchedule,
  getPrimaryScheduleForReminder,
  getSchedulesForReminder,
  insertSchedule,
  SCHEDULING_STATUSES,
  updateSchedule,
} from '../../repositories/scheduleRepository';
import {
  listScheduledNotificationsForReminder,
  SCHEDULED_NOTIFICATION_STATUSES,
  updateScheduledNotificationStatus,
} from '../../repositories/scheduledNotificationRepository';
import { expoNotificationAdapter } from '../../services/notifications/expoNotificationAdapter';
import { generateUuid } from '../../utils/uuid';
import { getGlobalCurrencyPreference } from '../settings/currency';

export const SHOW_DETAILS_META_KEY = 'notification_show_details';
export const PRESENTATION_STYLE_META_KEY = 'notification_presentation_style';
export const SHOW_ACTIONS_META_KEY = 'notification_show_actions';
export const FULL_SCREEN_ALARM_META_KEY = 'notification_fullscreen_alarm';
export const SOUND_MODE_META_KEY = 'notification_sound_mode';
export const VIBRATE_META_KEY = 'notification_vibrate';

export async function getNotificationShowDetailsPreference(db) {
  const record = await getMeta(db, SHOW_DETAILS_META_KEY);
  if (record?.value === 'false') {
    return false;
  }
  return true;
}

export async function setNotificationShowDetailsPreference(db, showDetails) {
  const enabled = Boolean(showDetails);
  await setMeta(db, SHOW_DETAILS_META_KEY, enabled ? 'true' : 'false');
  await setMeta(
    db,
    PRESENTATION_STYLE_META_KEY,
    enabled
      ? NOTIFICATION_PRESENTATION_STYLES.DETAILED
      : NOTIFICATION_PRESENTATION_STYLES.PRIVATE
  );
  return enabled;
}

export async function getNotificationPresentationStylePreference(db) {
  const record = await getMeta(db, PRESENTATION_STYLE_META_KEY);
  if (record?.value) {
    return normalizePresentationStyle(record.value);
  }
  const legacyShowDetails = await getNotificationShowDetailsPreference(db);
  return legacyShowDetails
    ? NOTIFICATION_PRESENTATION_STYLES.DETAILED
    : NOTIFICATION_PRESENTATION_STYLES.PRIVATE;
}

export async function setNotificationPresentationStylePreference(db, style) {
  const normalized = normalizePresentationStyle(style);
  await setMeta(db, PRESENTATION_STYLE_META_KEY, normalized);
  await setMeta(
    db,
    SHOW_DETAILS_META_KEY,
    normalized !== NOTIFICATION_PRESENTATION_STYLES.PRIVATE ? 'true' : 'false'
  );
  return normalized;
}

export async function getNotificationShowActionsPreference(db) {
  const record = await getMeta(db, SHOW_ACTIONS_META_KEY);
  if (record?.value === 'false') {
    return false;
  }
  return true;
}

export async function setNotificationShowActionsPreference(db, showActions) {
  const normalized = Boolean(showActions);
  await setMeta(db, SHOW_ACTIONS_META_KEY, normalized ? 'true' : 'false');
  return normalized;
}

export async function getNotificationFullScreenAlarmPreference(db) {
  const record = await getMeta(db, FULL_SCREEN_ALARM_META_KEY);
  return record?.value === 'true';
}

export async function setNotificationFullScreenAlarmPreference(db, enabled) {
  const normalized = Boolean(enabled);
  await setMeta(db, FULL_SCREEN_ALARM_META_KEY, normalized ? 'true' : 'false');
  return normalized;
}

export async function getNotificationPresentationSettings(db) {
  const [presentationStyle, showActions, fullScreenAlarm] = await Promise.all([
    getNotificationPresentationStylePreference(db),
    getNotificationShowActionsPreference(db),
    getNotificationFullScreenAlarmPreference(db),
  ]);
  return {
    presentationStyle,
    showDetails:
      presentationStyle !== NOTIFICATION_PRESENTATION_STYLES.PRIVATE,
    showActions,
    fullScreenAlarm,
  };
}

export async function getNotificationSoundPreference(db) {
  const record = await getMeta(db, SOUND_MODE_META_KEY);
  return normalizeSoundMode(record?.value);
}

export async function setNotificationSoundPreference(db, mode) {
  const normalized = normalizeSoundMode(mode);
  await setMeta(db, SOUND_MODE_META_KEY, normalized);
  return normalized;
}

export async function getNotificationVibratePreference(db) {
  const record = await getMeta(db, VIBRATE_META_KEY);
  if (record?.value === 'false') {
    return false;
  }
  return true;
}

export async function setNotificationVibratePreference(db, vibrate) {
  const normalized = Boolean(vibrate);
  await setMeta(db, VIBRATE_META_KEY, normalized ? 'true' : 'false');
  return normalized;
}

export async function getNotificationSoundSettings(db) {
  const [soundMode, vibrate] = await Promise.all([
    getNotificationSoundPreference(db),
    getNotificationVibratePreference(db),
  ]);
  return {
    soundMode: soundMode ?? NOTIFICATION_SOUND_MODES.DEFAULT,
    vibrate,
  };
}

/**
 * Persists a reminder's schedule configuration (one-time or repeat-until)
 * without yet submitting OS notifications.
 */
export async function saveScheduleConfigForReminder(db, reminder, repeatConfig) {
  const existing = await getPrimaryScheduleForReminder(db, reminder.id);
  const nowUtc = new Date().toISOString();
  const normalized = repeatConfig ?? {
    scheduleType: 'one_time',
    endCondition: REPEAT_END_CONDITIONS.NONE,
    intervalValue: null,
    intervalUnit: null,
    endsAtUtc: null,
    maxOccurrences: null,
  };

  if (existing) {
    return updateSchedule(db, existing.id, {
      scheduleType: normalized.scheduleType,
      startsAtUtc: reminder.dueAtUtc,
      timezoneId: reminder.timezoneId,
      intervalValue: normalized.intervalValue,
      intervalUnit: normalized.intervalUnit,
      endCondition: normalized.endCondition,
      endsAtUtc: normalized.endsAtUtc,
      maxOccurrences: normalized.maxOccurrences,
      enabled: existing.enabled,
      deviceNotificationId: existing.deviceNotificationId,
      schedulingStatus: existing.schedulingStatus,
      lastError: existing.lastError,
      updatedAtUtc: nowUtc,
    });
  }

  return insertSchedule(db, {
    id: generateUuid(),
    reminderId: reminder.id,
    scheduleType: normalized.scheduleType,
    startsAtUtc: reminder.dueAtUtc,
    timezoneId: reminder.timezoneId,
    intervalValue: normalized.intervalValue,
    intervalUnit: normalized.intervalUnit,
    endCondition: normalized.endCondition,
    endsAtUtc: normalized.endsAtUtc,
    maxOccurrences: normalized.maxOccurrences,
    enabled: true,
    deviceNotificationId: null,
    schedulingStatus: SCHEDULING_STATUSES.UNSCHEDULED,
    lastError: null,
    createdAtUtc: nowUtc,
    updatedAtUtc: nowUtc,
  });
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
  const trackedNotifications = await listScheduledNotificationsForReminder(db, reminderId, {
    status: SCHEDULED_NOTIFICATION_STATUSES.SCHEDULED,
  });
  const nowUtc = new Date().toISOString();
  const cancelledDeviceIds = new Set();

  for (const tracked of trackedNotifications) {
    if (tracked.deviceNotificationId) {
      cancelledDeviceIds.add(tracked.deviceNotificationId);
      try {
        await adapter.cancel(tracked.deviceNotificationId);
      } catch {
        // Best-effort cancellation.
      }
    }

    await updateScheduledNotificationStatus(
      db,
      tracked.id,
      SCHEDULED_NOTIFICATION_STATUSES.CANCELLED,
      nowUtc
    );

    await logEvent(db, {
      reminderId,
      scheduleId: tracked.scheduleId,
      deviceNotificationId: tracked.deviceNotificationId,
      eventType: NOTIFICATION_EVENT_TYPES.CANCELLED,
      details: reason,
    });
  }

  for (const schedule of schedules) {
    const previousDeviceId = schedule.deviceNotificationId;

    if (previousDeviceId && !cancelledDeviceIds.has(previousDeviceId)) {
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
        scheduleType: schedule.scheduleType,
        startsAtUtc: schedule.startsAtUtc,
        timezoneId: schedule.timezoneId,
        intervalValue: schedule.intervalValue,
        intervalUnit: schedule.intervalUnit,
        endCondition: schedule.endCondition,
        endsAtUtc: schedule.endsAtUtc,
        maxOccurrences: schedule.maxOccurrences,
        enabled: false,
        deviceNotificationId: null,
        schedulingStatus: SCHEDULING_STATUSES.CANCELLED,
        lastError: null,
        updatedAtUtc: nowUtc,
      });

      if (!previousDeviceId || !cancelledDeviceIds.has(previousDeviceId)) {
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

  const [presentation, soundSettings, currencyCode] = await Promise.all([
    getNotificationPresentationSettings(db),
    getNotificationSoundSettings(db),
    getGlobalCurrencyPreference(db),
  ]);
  const content = buildNotificationContent(reminder, {
    presentationStyle: presentation.presentationStyle,
    currencyCode,
  });

  try {
    const { deviceNotificationId } = await adapter.scheduleOneTime({
      triggerDate,
      title: content.title,
      subtitle: content.subtitle,
      body: content.body,
      data: content.data,
      soundMode: soundSettings.soundMode,
      vibrate: soundSettings.vibrate,
      showActions: presentation.showActions,
      fullScreenAlarm: presentation.fullScreenAlarm,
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
