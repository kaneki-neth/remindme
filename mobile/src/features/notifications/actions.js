import { buildNotificationContent } from '../../domain/notifications/content';
import { calculateSnoozeTarget, SNOOZE_PRESETS } from '../../domain/notifications/snooze';
import { calculateNextOccurrenceAfterCompletion } from '../../domain/recurrence/calculator';
import { REPEAT_END_CONDITIONS } from '../../domain/recurrence/constants';
import { REMINDER_STATUSES } from '../../domain/reminders/constants';
import {
  canAcknowledgeOccurrence,
  canCompleteOccurrence,
  OCCURRENCE_STATUSES,
} from '../../domain/reminders/occurrenceState';
import {
  NOTIFICATION_EVENT_TYPES,
  recordNotificationEvent,
} from '../../repositories/notificationEventRepository';
import {
  countOccurrencesForReminder,
  getLatestOccurrenceForReminder,
  insertOccurrence,
  updateOccurrence,
} from '../../repositories/occurrenceRepository';
import { getRecurrenceRuleForReminder } from '../../repositories/recurrenceRuleRepository';
import {
  getReminderById,
  updateReminderDueAt,
  updateReminderStatus,
} from '../../repositories/reminderRepository';
import { getPrimaryScheduleForReminder } from '../../repositories/scheduleRepository';
import {
  getActiveSnoozesForReminder,
  insertSnoozeRecord,
  SNOOZE_STATUSES,
  updateSnoozeStatus,
} from '../../repositories/snoozeRepository';
import {
  expoNotificationAdapter,
  NOTIFICATION_ACTION_IDS,
} from '../../services/notifications/expoNotificationAdapter';
import { generateUuid } from '../../utils/uuid';
import { reconcileReminderNotifications } from './reconciler';
import {
  cancelSchedulesForReminder,
  getNotificationPresentationSettings,
  getNotificationSoundSettings,
} from './scheduler';

async function ensureCurrentOccurrence(db, reminder, nowUtc) {
  const existing = await getLatestOccurrenceForReminder(db, reminder.id);
  if (existing) {
    return existing;
  }

  return insertOccurrence(db, {
    id: generateUuid(),
    reminderId: reminder.id,
    scheduledForUtc: reminder.dueAtUtc,
    timezoneId: reminder.timezoneId,
    status: OCCURRENCE_STATUSES.PENDING,
    acknowledgedAtUtc: null,
    completedAtUtc: null,
    createdAtUtc: nowUtc,
    updatedAtUtc: nowUtc,
  });
}

async function logEvent(db, { reminderId, deviceNotificationId, eventType, details, nowUtc }) {
  await recordNotificationEvent(db, {
    id: generateUuid(),
    reminderId,
    scheduleId: null,
    deviceNotificationId: deviceNotificationId ?? null,
    eventType,
    occurredAtUtc: nowUtc,
    details: details ?? null,
  });
}

/**
 * Cancels all active snooze notifications for a reminder and marks their
 * snooze_records as cancelled.
 */
export async function cancelActiveSnoozesForReminder(
  db,
  reminderId,
  adapter = expoNotificationAdapter,
  reason = 'Snooze cancelled.',
  { now = new Date() } = {}
) {
  const activeSnoozes = await getActiveSnoozesForReminder(db, reminderId);
  const nowUtc = now.toISOString();

  for (const snooze of activeSnoozes) {
    if (snooze.deviceNotificationId) {
      try {
        await adapter.cancel(snooze.deviceNotificationId);
      } catch {
        // Best-effort cancellation; still mark snooze cancelled locally.
      }
    }

    await updateSnoozeStatus(db, snooze.id, SNOOZE_STATUSES.CANCELLED, nowUtc);
    await logEvent(db, {
      reminderId,
      deviceNotificationId: snooze.deviceNotificationId,
      eventType: NOTIFICATION_EVENT_TYPES.CANCELLED,
      details: reason,
      nowUtc,
    });
  }
}

/**
 * Records that the user acknowledged the reminder.
 * NEVER marks the reminder or occurrence as completed.
 * Idempotent if already acknowledged or completed.
 */
export async function acknowledgeReminder(
  db,
  reminderId,
  { adapter = expoNotificationAdapter, now = new Date(), sourceNotificationId = null } = {}
) {
  const reminder = await getReminderById(db, reminderId);
  if (!reminder) {
    throw new Error('Reminder not found.');
  }

  const nowUtc = now.toISOString();
  const occurrence = await ensureCurrentOccurrence(db, reminder, nowUtc);

  if (!canAcknowledgeOccurrence(occurrence)) {
    return { reminder, occurrence, changed: false };
  }

  const updatedOccurrence = await updateOccurrence(db, occurrence.id, {
    status: OCCURRENCE_STATUSES.ACKNOWLEDGED,
    acknowledgedAtUtc: nowUtc,
    completedAtUtc: occurrence.completedAtUtc,
    updatedAtUtc: nowUtc,
  });

  // Stop only schedules whose end condition is acknowledgment.
  // Keep repeat-until-completed schedules active.
  const primarySchedule = await getPrimaryScheduleForReminder(db, reminder.id);
  if (primarySchedule?.endCondition === REPEAT_END_CONDITIONS.ACKNOWLEDGED) {
    await cancelSchedulesForReminder(
      db,
      reminder.id,
      adapter,
      'Reminder acknowledged; repeat-until-acknowledged stopped.'
    );
  }

  await logEvent(db, {
    reminderId: reminder.id,
    deviceNotificationId: sourceNotificationId,
    eventType: NOTIFICATION_EVENT_TYPES.ACKNOWLEDGED,
    details: 'Reminder acknowledged without completing.',
    nowUtc,
  });

  return {
    reminder,
    occurrence: updatedOccurrence,
    changed: true,
  };
}

/**
 * Marks the current occurrence completed and cancels all pending scheduled
 * notifications and active snoozes for that occurrence.
 * - For non-recurring reminders: marks the reminder completed.
 * - For recurring reminders: preserves occurrence history, computes the next
 *   occurrence, advances due_at_utc while keeping the reminder active, and
 *   schedules notifications for the next occurrence (or marks the reminder
 *   completed if the recurrence end condition has been reached).
 * Idempotent if already completed.
 */
export async function completeReminder(
  db,
  reminderId,
  {
    adapter = expoNotificationAdapter,
    now = new Date(),
    sourceNotificationId = null,
    completionMetadata = null,
  } = {}
) {
  const reminder = await getReminderById(db, reminderId);
  if (!reminder) {
    throw new Error('Reminder not found.');
  }

  const nowUtc = now.toISOString();
  const occurrence = await ensureCurrentOccurrence(db, reminder, nowUtc);

  if (
    !canCompleteOccurrence(occurrence) &&
    reminder.status === REMINDER_STATUSES.COMPLETED
  ) {
    return { reminder, occurrence, nextOccurrence: null, changed: false };
  }

  const updateFields = {
    status: OCCURRENCE_STATUSES.COMPLETED,
    acknowledgedAtUtc: occurrence.acknowledgedAtUtc,
    completedAtUtc: nowUtc,
    updatedAtUtc: nowUtc,
  };
  if (completionMetadata && typeof completionMetadata === 'object') {
    updateFields.completionMetadata = completionMetadata;
  }

  const updatedOccurrence = canCompleteOccurrence(occurrence)
    ? await updateOccurrence(db, occurrence.id, updateFields)
    : occurrence;

  await cancelSchedulesForReminder(db, reminder.id, adapter, 'Reminder completed.');
  await cancelActiveSnoozesForReminder(
    db,
    reminder.id,
    adapter,
    'Reminder completed before snooze triggered.',
    { now }
  );

  const recurrenceRule = await getRecurrenceRuleForReminder(db, reminder.id);
  let finalReminder = reminder;
  let nextOccurrence = null;

  if (recurrenceRule) {
    const totalOccurrences = await countOccurrencesForReminder(db, reminder.id);
    const completedCount = Math.max(1, totalOccurrences);
    const nextDueDate = calculateNextOccurrenceAfterCompletion(recurrenceRule, {
      completedAt: now,
      completedOccurrenceCount: completedCount,
    });

    if (nextDueDate) {
      const nextDueUtc = nextDueDate.toISOString();
      const advanced = await updateReminderDueAt(db, reminder.id, nextDueUtc, nowUtc);
      finalReminder = advanced ?? { ...reminder, dueAtUtc: nextDueUtc };

      // Ensure created_at_utc is strictly after the completed occurrence so latest-occurrence ordering is deterministic.
      const nextCreatedUtc = new Date(now.getTime() + 1).toISOString();
      nextOccurrence = await insertOccurrence(db, {
        id: generateUuid(),
        reminderId: reminder.id,
        scheduledForUtc: nextDueUtc,
        timezoneId: recurrenceRule.timezoneId ?? reminder.timezoneId,
        status: OCCURRENCE_STATUSES.PENDING,
        acknowledgedAtUtc: null,
        completedAtUtc: null,
        createdAtUtc: nextCreatedUtc,
        updatedAtUtc: nextCreatedUtc,
      });

      await reconcileReminderNotifications(db, reminder.id, { adapter, now });
    } else {
      finalReminder =
        reminder.status === REMINDER_STATUSES.COMPLETED
          ? reminder
          : (await updateReminderStatus(
              db,
              reminder.id,
              REMINDER_STATUSES.COMPLETED,
              nowUtc
            )) ?? reminder;
    }
  } else {
    finalReminder =
      reminder.status === REMINDER_STATUSES.COMPLETED
        ? reminder
        : (await updateReminderStatus(
            db,
            reminder.id,
            REMINDER_STATUSES.COMPLETED,
            nowUtc
          )) ?? reminder;
  }

  await logEvent(db, {
    reminderId: reminder.id,
    deviceNotificationId: sourceNotificationId,
    eventType: NOTIFICATION_EVENT_TYPES.ACTION_RECEIVED,
    details: nextOccurrence
      ? `Occurrence completed; next occurrence scheduled for ${nextOccurrence.scheduledForUtc}.`
      : 'Reminder marked completed.',
    nowUtc,
  });

  return {
    reminder: finalReminder,
    occurrence: updatedOccurrence,
    nextOccurrence,
    changed: true,
  };
}

/**
 * Creates a separate later snooze notification without altering the reminder's
 * original due_at_utc or recurrence rule. Replaces any previous active snooze.
 */
export async function snoozeReminder(
  db,
  reminderId,
  {
    preset,
    customDate,
    adapter = expoNotificationAdapter,
    now = new Date(),
    originalNotificationId = null,
  } = {}
) {
  const target = calculateSnoozeTarget({ preset, customDate, now });
  if (!target.isValid) {
    return { snooze: null, error: target.error };
  }

  const reminder = await getReminderById(db, reminderId);
  if (!reminder) {
    throw new Error('Reminder not found.');
  }

  if (reminder.status !== REMINDER_STATUSES.ACTIVE) {
    return { snooze: null, error: 'Only active reminders can be snoozed.' };
  }

  const nowUtc = now.toISOString();
  const occurrence = await ensureCurrentOccurrence(db, reminder, nowUtc);

  let permission;
  try {
    permission = await adapter.getPermissionStatus();
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to check notification permission.';
    await logEvent(db, {
      reminderId: reminder.id,
      eventType: NOTIFICATION_EVENT_TYPES.SCHEDULING_FAILED,
      details: message,
      nowUtc,
    });
    return { snooze: null, error: message };
  }

  if (!permission.granted) {
    const message =
      permission.status === 'denied'
        ? 'Notification permission is denied. Enable it in system settings to snooze.'
        : 'Allow notification permission in Settings before snoozing.';
    await logEvent(db, {
      reminderId: reminder.id,
      eventType: NOTIFICATION_EVENT_TYPES.SCHEDULING_FAILED,
      details: message,
      nowUtc,
    });
    return { snooze: null, error: message };
  }

  await cancelActiveSnoozesForReminder(
    db,
    reminder.id,
    adapter,
    'Replaced by a newer snooze.',
    { now }
  );

  const [presentation, soundSettings] = await Promise.all([
    getNotificationPresentationSettings(db),
    getNotificationSoundSettings(db),
  ]);
  const content = buildNotificationContent(reminder, {
    presentationStyle: presentation.presentationStyle,
  });

  try {
    const { deviceNotificationId } = await adapter.scheduleOneTime({
      triggerDate: target.snoozedUntilDate,
      title: content.title,
      subtitle: content.subtitle,
      body: content.body,
      data: {
        ...content.data,
        isSnooze: true,
      },
      soundMode: soundSettings.soundMode,
      vibrate: soundSettings.vibrate,
      showActions: presentation.showActions,
      fullScreenAlarm: presentation.fullScreenAlarm,
    });

    const snooze = await insertSnoozeRecord(db, {
      id: generateUuid(),
      reminderId: reminder.id,
      occurrenceId: occurrence.id,
      originalNotificationId,
      deviceNotificationId,
      snoozedUntilUtc: target.snoozedUntilUtc,
      status: SNOOZE_STATUSES.ACTIVE,
      createdAtUtc: nowUtc,
      updatedAtUtc: nowUtc,
    });

    await logEvent(db, {
      reminderId: reminder.id,
      deviceNotificationId,
      eventType: NOTIFICATION_EVENT_TYPES.SNOOZED,
      details: `Snoozed until ${target.snoozedUntilUtc}`,
      nowUtc,
    });

    return { snooze, error: null };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to schedule snooze notification.';
    await logEvent(db, {
      reminderId: reminder.id,
      eventType: NOTIFICATION_EVENT_TYPES.SCHEDULING_FAILED,
      details: message,
      nowUtc,
    });
    return { snooze: null, error: message };
  }
}

/**
 * Handles an OS notification interaction (action button or tap).
 */
export async function handleNotificationResponse(
  db,
  response,
  { adapter = expoNotificationAdapter, now = new Date() } = {}
) {
  const actionIdentifier = response?.actionIdentifier;
  const request = response?.notification?.request;
  const reminderId = request?.content?.data?.reminderId;
  const sourceNotificationId = request?.identifier ?? null;

  if (!reminderId || typeof reminderId !== 'string') {
    return { handled: false, reminderId: null, action: null };
  }

  if (actionIdentifier === NOTIFICATION_ACTION_IDS.ACKNOWLEDGE) {
    await acknowledgeReminder(db, reminderId, { adapter, now, sourceNotificationId });
    return { handled: true, reminderId, action: NOTIFICATION_ACTION_IDS.ACKNOWLEDGE };
  }

  if (actionIdentifier === NOTIFICATION_ACTION_IDS.COMPLETE) {
    await completeReminder(db, reminderId, { adapter, now, sourceNotificationId });
    return { handled: true, reminderId, action: NOTIFICATION_ACTION_IDS.COMPLETE };
  }

  if (actionIdentifier === NOTIFICATION_ACTION_IDS.SNOOZE_15M) {
    await snoozeReminder(db, reminderId, {
      preset: SNOOZE_PRESETS.FIFTEEN_MINUTES,
      adapter,
      now,
      originalNotificationId: sourceNotificationId,
    });
    return { handled: true, reminderId, action: NOTIFICATION_ACTION_IDS.SNOOZE_15M };
  }

  return { handled: true, reminderId, action: 'OPEN' };
}
