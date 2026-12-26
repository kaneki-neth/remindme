import { buildNotificationContent } from '../../domain/notifications/content';
import {
  DEFAULT_MAX_GLOBAL_NOTIFICATIONS,
  DEFAULT_MAX_REPEATS_PER_OCCURRENCE,
  DEFAULT_ROLLING_HORIZON_MS,
  planNotificationsForReminder,
} from '../../domain/notifications/repeatPlanner';
import { REPEAT_END_CONDITIONS } from '../../domain/recurrence/constants';
import { REMINDER_STATUSES } from '../../domain/reminders/constants';
import {
  NOTIFICATION_EVENT_TYPES,
  recordNotificationEvent,
} from '../../repositories/notificationEventRepository';
import { getLatestOccurrenceForReminder } from '../../repositories/occurrenceRepository';
import { getReminderById, listReminders } from '../../repositories/reminderRepository';
import {
  getPrimaryScheduleForReminder,
  insertSchedule,
  SCHEDULING_STATUSES,
  updateSchedule,
} from '../../repositories/scheduleRepository';
import {
  insertScheduledNotification,
  listScheduledNotifications,
  listScheduledNotificationsForReminder,
  SCHEDULED_NOTIFICATION_STATUSES,
  updateScheduledNotificationStatus,
} from '../../repositories/scheduledNotificationRepository';
import { getActiveSnoozesForReminder } from '../../repositories/snoozeRepository';
import { expoNotificationAdapter } from '../../services/notifications/expoNotificationAdapter';
import { generateUuid } from '../../utils/uuid';
import { getGlobalCurrencyPreference } from '../settings/currency';
import {
  getNotificationPresentationSettings,
  getNotificationSoundSettings,
} from './scheduler';

async function logEvent(
  db,
  { reminderId, scheduleId, deviceNotificationId, eventType, details, nowUtc }
) {
  await recordNotificationEvent(db, {
    id: generateUuid(),
    reminderId,
    scheduleId: scheduleId ?? null,
    deviceNotificationId: deviceNotificationId ?? null,
    eventType,
    occurredAtUtc: nowUtc,
    details: details ?? null,
  });
}

async function cancelTrackedNotifications(db, trackedRows, adapter, reason, nowUtc) {
  let cancelledCount = 0;
  const countsByReminder = new Map();

  for (const row of trackedRows) {
    if (row.deviceNotificationId) {
      try {
        await adapter.cancel(row.deviceNotificationId);
      } catch {
        // Best-effort OS cancel.
      }
    }
    await updateScheduledNotificationStatus(
      db,
      row.id,
      SCHEDULED_NOTIFICATION_STATUSES.CANCELLED,
      nowUtc
    );

    const existing = countsByReminder.get(row.reminderId);
    if (existing) {
      existing.count += 1;
    } else {
      countsByReminder.set(row.reminderId, {
        reminderId: row.reminderId,
        scheduleId: row.scheduleId,
        deviceNotificationId: row.deviceNotificationId,
        count: 1,
      });
    }
    cancelledCount += 1;
  }

  for (const entry of countsByReminder.values()) {
    await logEvent(db, {
      reminderId: entry.reminderId,
      scheduleId: entry.scheduleId,
      deviceNotificationId: entry.count === 1 ? entry.deviceNotificationId : null,
      eventType: NOTIFICATION_EVENT_TYPES.CANCELLED,
      details:
        entry.count > 1 ? `Cancelled ${entry.count} scheduled alerts (${reason})` : reason,
      nowUtc,
    });
  }

  return cancelledCount;
}

async function ensureScheduleRow(db, reminder, existingSchedule, fields, nowUtc) {
  if (existingSchedule) {
    return updateSchedule(db, existingSchedule.id, {
      scheduleType: existingSchedule.scheduleType,
      startsAtUtc: reminder.dueAtUtc,
      timezoneId: reminder.timezoneId,
      intervalValue: existingSchedule.intervalValue,
      intervalUnit: existingSchedule.intervalUnit,
      endCondition: existingSchedule.endCondition,
      endsAtUtc: existingSchedule.endsAtUtc,
      maxOccurrences: existingSchedule.maxOccurrences,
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
    intervalValue: null,
    intervalUnit: null,
    endCondition: REPEAT_END_CONDITIONS.NONE,
    endsAtUtc: null,
    maxOccurrences: null,
    enabled: fields.enabled,
    deviceNotificationId: fields.deviceNotificationId,
    schedulingStatus: fields.schedulingStatus,
    lastError: fields.lastError,
    createdAtUtc: nowUtc,
    updatedAtUtc: nowUtc,
  });
}

/**
 * Reconciles all pending OS notifications for a single reminder (including
 * primary due notification and any repeat-until follow-ups within the rolling window).
 */
export async function reconcileReminderNotifications(
  db,
  reminderId,
  {
    adapter = expoNotificationAdapter,
    now = new Date(),
    horizonMs = DEFAULT_ROLLING_HORIZON_MS,
    maxRepeatsPerOccurrence = DEFAULT_MAX_REPEATS_PER_OCCURRENCE,
  } = {}
) {
  const nowUtc = now.toISOString();
  const reminder = await getReminderById(db, reminderId);
  const existingSchedule = await getPrimaryScheduleForReminder(db, reminderId);
  const tracked = await listScheduledNotificationsForReminder(db, reminderId, {
    status: SCHEDULED_NOTIFICATION_STATUSES.SCHEDULED,
  });

  // Cancel any previously tracked notifications for this reminder before re-planning.
  await cancelTrackedNotifications(
    db,
    tracked,
    adapter,
    'Reconciling reminder schedule.',
    nowUtc
  );

  // Also cancel legacy single deviceNotificationId on reminder_schedules if not already cancelled.
  const trackedDeviceIds = new Set(tracked.map((t) => t.deviceNotificationId).filter(Boolean));
  if (
    existingSchedule?.deviceNotificationId &&
    !trackedDeviceIds.has(existingSchedule.deviceNotificationId)
  ) {
    try {
      await adapter.cancel(existingSchedule.deviceNotificationId);
    } catch {
      // Best-effort cancel.
    }
  }

  if (!reminder || reminder.status !== REMINDER_STATUSES.ACTIVE || !reminder.dueAtUtc) {
    if (!existingSchedule) {
      return { schedule: null, scheduledCount: 0 };
    }
    const cancelledSchedule = await ensureScheduleRow(
      db,
      reminder ?? { id: reminderId, dueAtUtc: null, timezoneId: existingSchedule.timezoneId },
      existingSchedule,
      {
        enabled: false,
        deviceNotificationId: null,
        schedulingStatus: SCHEDULING_STATUSES.CANCELLED,
        lastError: null,
      },
      nowUtc
    );
    return { schedule: cancelledSchedule, scheduledCount: 0 };
  }

  const occurrence = await getLatestOccurrenceForReminder(db, reminder.id);
  const planned = planNotificationsForReminder({
    reminder,
    occurrence,
    schedule: existingSchedule,
    now,
    horizonMs,
    maxRepeatsPerOccurrence,
  });

  if (planned.length === 0) {
    const dueMs = new Date(reminder.dueAtUtc).getTime();
    const isPastWithoutRepeats =
      !Number.isNaN(dueMs) &&
      dueMs <= now.getTime() &&
      (!existingSchedule || existingSchedule.endCondition === REPEAT_END_CONDITIONS.NONE);

    const updated = await ensureScheduleRow(
      db,
      reminder,
      existingSchedule,
      {
        enabled: false,
        deviceNotificationId: null,
        schedulingStatus: SCHEDULING_STATUSES.UNSCHEDULED,
        lastError: isPastWithoutRepeats ? 'Due time is in the past.' : null,
      },
      nowUtc
    );
    return { schedule: updated, scheduledCount: 0 };
  }

  let permission;
  try {
    permission = await adapter.getPermissionStatus();
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to check notification permission.';
    const failed = await ensureScheduleRow(
      db,
      reminder,
      existingSchedule,
      {
        enabled: true,
        deviceNotificationId: null,
        schedulingStatus: SCHEDULING_STATUSES.FAILED,
        lastError: message,
      },
      nowUtc
    );
    await logEvent(db, {
      reminderId: reminder.id,
      scheduleId: failed?.id,
      eventType: NOTIFICATION_EVENT_TYPES.SCHEDULING_FAILED,
      details: message,
      nowUtc,
    });
    return { schedule: failed, scheduledCount: 0 };
  }

  if (!permission.granted) {
    const message =
      permission.status === 'denied'
        ? 'Notification permission is denied. Enable it in system settings.'
        : 'Notification permission has not been granted yet.';
    const failed = await ensureScheduleRow(
      db,
      reminder,
      existingSchedule,
      {
        enabled: true,
        deviceNotificationId: null,
        schedulingStatus: SCHEDULING_STATUSES.FAILED,
        lastError: message,
      },
      nowUtc
    );
    await logEvent(db, {
      reminderId: reminder.id,
      scheduleId: failed?.id,
      eventType: NOTIFICATION_EVENT_TYPES.SCHEDULING_FAILED,
      details: message,
      nowUtc,
    });
    return { schedule: failed, scheduledCount: 0 };
  }

  const [presentation, soundSettings, currencyCode] = await Promise.all([
    getNotificationPresentationSettings(db),
    getNotificationSoundSettings(db),
    getGlobalCurrencyPreference(db),
  ]);

  // Ensure a schedule row exists so scheduled_notifications can reference schedule_id.
  const baseSchedule = await ensureScheduleRow(
    db,
    reminder,
    existingSchedule,
    {
      enabled: true,
      deviceNotificationId: null,
      schedulingStatus: SCHEDULING_STATUSES.UNSCHEDULED,
      lastError: null,
    },
    nowUtc
  );

  let firstDeviceId = null;
  let scheduledCount = 0;
  let lastError = null;

  for (const item of planned) {
    const content = buildNotificationContent(reminder, {
      presentationStyle: presentation.presentationStyle,
      kind: item.kind,
      currencyCode,
    });
    try {
      const { deviceNotificationId } = await adapter.scheduleOneTime({
        triggerDate: item.fireAtDate,
        title: content.title,
        subtitle: content.subtitle,
        body: content.body,
        data: {
          ...content.data,
          occurrenceId: item.occurrenceId,
          scheduleId: baseSchedule?.id ?? null,
          kind: item.kind,
        },
        soundMode: soundSettings.soundMode,
        vibrate: soundSettings.vibrate,
        showActions: presentation.showActions,
        fullScreenAlarm: presentation.fullScreenAlarm,
      });

      if (!firstDeviceId) {
        firstDeviceId = deviceNotificationId;
      }

      await insertScheduledNotification(db, {
        id: generateUuid(),
        reminderId: reminder.id,
        occurrenceId: item.occurrenceId,
        scheduleId: baseSchedule?.id ?? null,
        deviceNotificationId,
        fireAtUtc: item.fireAtUtc,
        kind: item.kind,
        status: SCHEDULED_NOTIFICATION_STATUSES.SCHEDULED,
        createdAtUtc: nowUtc,
        updatedAtUtc: nowUtc,
      });

      await logEvent(db, {
        reminderId: reminder.id,
        scheduleId: baseSchedule?.id ?? null,
        deviceNotificationId,
        eventType: NOTIFICATION_EVENT_TYPES.SCHEDULED,
        details: `Scheduled (${item.kind}) for ${item.fireAtUtc}`,
        nowUtc,
      });

      scheduledCount += 1;
    } catch (err) {
      lastError =
        err instanceof Error ? err.message : 'Failed to schedule local notification.';
      await logEvent(db, {
        reminderId: reminder.id,
        scheduleId: baseSchedule?.id ?? null,
        eventType: NOTIFICATION_EVENT_TYPES.SCHEDULING_FAILED,
        details: lastError,
        nowUtc,
      });
    }
  }

  const finalSchedule = await ensureScheduleRow(
    db,
    reminder,
    baseSchedule,
    {
      enabled: true,
      deviceNotificationId: firstDeviceId,
      schedulingStatus:
        scheduledCount > 0 ? SCHEDULING_STATUSES.SCHEDULED : SCHEDULING_STATUSES.FAILED,
      lastError: scheduledCount > 0 ? null : lastError,
    },
    nowUtc
  );

  return { schedule: finalSchedule, scheduledCount };
}

/**
 * Full rolling-window reconciliation across all active reminders.
 * - Enforces a global OS notification budget (default 48, safe under iOS's 64 cap)
 * - Cancels stale/orphaned OS notifications
 * - Schedules missing desired notifications in chronological order
 */
export async function reconcileAllSchedules(
  db,
  {
    adapter = expoNotificationAdapter,
    now = new Date(),
    horizonMs = DEFAULT_ROLLING_HORIZON_MS,
    maxGlobalNotifications = DEFAULT_MAX_GLOBAL_NOTIFICATIONS,
    maxRepeatsPerOccurrence = DEFAULT_MAX_REPEATS_PER_OCCURRENCE,
  } = {}
) {
  const nowUtc = now.toISOString();
  const activeReminders = await listReminders(db, { status: REMINDER_STATUSES.ACTIVE });

  const allPlanned = [];
  const reminderMap = new Map();
  const scheduleMap = new Map();
  const activeSnoozeDeviceIds = new Set();

  for (const reminder of activeReminders) {
    reminderMap.set(reminder.id, reminder);
    const [schedule, occurrence, activeSnoozes] = await Promise.all([
      getPrimaryScheduleForReminder(db, reminder.id),
      getLatestOccurrenceForReminder(db, reminder.id),
      getActiveSnoozesForReminder(db, reminder.id),
    ]);
    if (schedule) {
      scheduleMap.set(reminder.id, schedule);
    }
    for (const snooze of activeSnoozes) {
      if (snooze.deviceNotificationId) {
        activeSnoozeDeviceIds.add(snooze.deviceNotificationId);
      }
    }

    const items = planNotificationsForReminder({
      reminder,
      occurrence,
      schedule,
      now,
      horizonMs,
      maxRepeatsPerOccurrence,
    });
    allPlanned.push(...items);
  }

  allPlanned.sort((a, b) => a.fireAtDate.getTime() - b.fireAtDate.getTime());

  // Reserve slots for active snoozes within the global budget.
  const availableBudget = Math.max(0, maxGlobalNotifications - activeSnoozeDeviceIds.size);
  const cappedPlanned = allPlanned.slice(0, availableBudget);
  const skippedByCapCount = Math.max(0, allPlanned.length - cappedPlanned.length);

  // Build desired key map: `${reminderId}|${fireAtUtc}|${kind}`
  const desiredByKey = new Map();
  for (const item of cappedPlanned) {
    const key = `${item.reminderId}|${item.fireAtUtc}|${item.kind}`;
    desiredByKey.set(key, item);
  }

  // Inspect existing tracked rows and OS pending notifications.
  const trackedRows = await listScheduledNotifications(db, {
    status: SCHEDULED_NOTIFICATION_STATUSES.SCHEDULED,
  });

  let osPending = [];
  try {
    osPending = (await adapter.listPending?.()) ?? [];
  } catch {
    osPending = [];
  }
  const osPendingIds = new Set(osPending.map((n) => n?.identifier).filter(Boolean));

  const keptKeys = new Set();
  const keptDeviceIds = new Set(activeSnoozeDeviceIds);
  const toCancelRows = [];

  for (const row of trackedRows) {
    const key = `${row.reminderId}|${row.fireAtUtc}|${row.kind}`;
    const stillInOs =
      osPending.length === 0 || (row.deviceNotificationId && osPendingIds.has(row.deviceNotificationId));

    if (desiredByKey.has(key) && stillInOs && !keptKeys.has(key)) {
      keptKeys.add(key);
      if (row.deviceNotificationId) {
        keptDeviceIds.add(row.deviceNotificationId);
      }
    } else {
      toCancelRows.push(row);
    }
  }

  let cancelledCount = await cancelTrackedNotifications(
    db,
    toCancelRows,
    adapter,
    'Cancelled obsolete notification during reconciliation.',
    nowUtc
  );

  // Cancel any orphaned OS notifications created by RemindMe that are no longer desired.
  for (const pending of osPending) {
    const id = pending?.identifier;
    const data = pending?.content?.data;
    if (!id || !data?.reminderId || data?.isSnooze) {
      continue;
    }
    if (!keptDeviceIds.has(id)) {
      try {
        await adapter.cancel(id);
        cancelledCount += 1;
      } catch {
        // Best-effort cleanup.
      }
    }
  }

  // Check notification permission before scheduling missing items.
  let permission = { granted: false, status: 'undetermined' };
  try {
    permission = await adapter.getPermissionStatus();
  } catch {
    permission = { granted: false, status: 'denied' };
  }

  const toSchedule = [];
  for (const [key, item] of desiredByKey.entries()) {
    if (!keptKeys.has(key)) {
      toSchedule.push(item);
    }
  }

  let scheduledCount = 0;
  let failedCount = 0;

  if (!permission.granted) {
    failedCount = toSchedule.length;
    return {
      totalDesired: allPlanned.length,
      keptCount: keptKeys.size,
      scheduledCount,
      cancelledCount,
      skippedByCapCount,
      failedCount,
      permissionGranted: false,
    };
  }

  const [presentation, soundSettings, currencyCode] = await Promise.all([
    getNotificationPresentationSettings(db),
    getNotificationSoundSettings(db),
    getGlobalCurrencyPreference(db),
  ]);

  for (const item of toSchedule) {
    const reminder = reminderMap.get(item.reminderId);
    if (!reminder) {
      continue;
    }

    let schedule = scheduleMap.get(reminder.id);
    if (!schedule) {
      schedule = await ensureScheduleRow(
        db,
        reminder,
        null,
        {
          enabled: true,
          deviceNotificationId: null,
          schedulingStatus: SCHEDULING_STATUSES.UNSCHEDULED,
          lastError: null,
        },
        nowUtc
      );
      if (schedule) {
        scheduleMap.set(reminder.id, schedule);
      }
    }

    const content = buildNotificationContent(reminder, {
      presentationStyle: presentation.presentationStyle,
      kind: item.kind,
      currencyCode,
    });
    try {
      const { deviceNotificationId } = await adapter.scheduleOneTime({
        triggerDate: item.fireAtDate,
        title: content.title,
        subtitle: content.subtitle,
        body: content.body,
        data: {
          ...content.data,
          occurrenceId: item.occurrenceId,
          scheduleId: schedule?.id ?? null,
          kind: item.kind,
        },
        soundMode: soundSettings.soundMode,
        vibrate: soundSettings.vibrate,
        showActions: presentation.showActions,
        fullScreenAlarm: presentation.fullScreenAlarm,
      });

      await insertScheduledNotification(db, {
        id: generateUuid(),
        reminderId: reminder.id,
        occurrenceId: item.occurrenceId,
        scheduleId: schedule?.id ?? null,
        deviceNotificationId,
        fireAtUtc: item.fireAtUtc,
        kind: item.kind,
        status: SCHEDULED_NOTIFICATION_STATUSES.SCHEDULED,
        createdAtUtc: nowUtc,
        updatedAtUtc: nowUtc,
      });

      if (schedule && !schedule.deviceNotificationId) {
        const updatedSchedule = await ensureScheduleRow(
          db,
          reminder,
          schedule,
          {
            enabled: true,
            deviceNotificationId,
            schedulingStatus: SCHEDULING_STATUSES.SCHEDULED,
            lastError: null,
          },
          nowUtc
        );
        if (updatedSchedule) {
          scheduleMap.set(reminder.id, updatedSchedule);
        }
      }

      await logEvent(db, {
        reminderId: reminder.id,
        scheduleId: schedule?.id ?? null,
        deviceNotificationId,
        eventType: NOTIFICATION_EVENT_TYPES.SCHEDULED,
        details: `Reconciled (${item.kind}) for ${item.fireAtUtc}`,
        nowUtc,
      });

      scheduledCount += 1;
    } catch (err) {
      failedCount += 1;
      const message =
        err instanceof Error ? err.message : 'Failed to schedule local notification.';
      await logEvent(db, {
        reminderId: reminder.id,
        scheduleId: schedule?.id ?? null,
        eventType: NOTIFICATION_EVENT_TYPES.SCHEDULING_FAILED,
        details: message,
        nowUtc,
      });
    }
  }

  return {
    totalDesired: allPlanned.length,
    keptCount: keptKeys.size,
    scheduledCount,
    cancelledCount,
    skippedByCapCount,
    failedCount,
    permissionGranted: true,
  };
}
