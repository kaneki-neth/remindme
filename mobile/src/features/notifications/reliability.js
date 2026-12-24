import { calculateNextFixedOccurrence } from '../../domain/recurrence/calculator';
import { RECURRENCE_MODES } from '../../domain/recurrence/constants';
import { REMINDER_STATUSES } from '../../domain/reminders/constants';
import { getMeta, setMeta } from '../../repositories/appMetaRepository';
import {
  getRecurrenceRuleForReminder,
  upsertRecurrenceRule,
} from '../../repositories/recurrenceRuleRepository';
import {
  listReminders,
  updateReminderDueAt,
} from '../../repositories/reminderRepository';
import { expoNotificationAdapter } from '../../services/notifications/expoNotificationAdapter';
import { getDeviceTimezoneId } from '../../utils/datetime';
import { reconcileAllSchedules } from './reconciler';

export const LAST_TIMEZONE_META_KEY = 'reliability_last_timezone_id';
export const LAST_PERMISSION_META_KEY = 'reliability_last_permission_status';
export const LAST_RECONCILED_META_KEY = 'reliability_last_reconciled_at_utc';

/**
 * Recalculates upcoming due times for active fixed-schedule recurring reminders
 * when the device timezone changes, keeping calendar wall-clock times aligned
 * while leaving one-time reminders at their exact UTC instant.
 */
async function adjustFixedRecurrencesForTimezoneChange(db, newTimezoneId, now) {
  const activeReminders = await listReminders(db, { status: REMINDER_STATUSES.ACTIVE });
  const nowUtc = now.toISOString();
  let adjustedCount = 0;

  for (const reminder of activeReminders) {
    const rule = await getRecurrenceRuleForReminder(db, reminder.id);
    if (!rule || rule.mode !== RECURRENCE_MODES.FIXED_SCHEDULE) {
      continue;
    }

    const updatedRule = {
      ...rule,
      timezoneId: newTimezoneId,
      updatedAtUtc: nowUtc,
    };
    await upsertRecurrenceRule(db, updatedRule);

    const nextDue = calculateNextFixedOccurrence(updatedRule, {
      afterDate: now,
    });
    if (nextDue) {
      await updateReminderDueAt(db, reminder.id, nextDue.toISOString(), nowUtc);
      adjustedCount += 1;
    }
  }

  return adjustedCount;
}

/**
 * Runs startup / foreground reliability checks:
 * 1. Detects device timezone changes and realigns fixed-schedule recurrences
 *    (leaving one-time instants untouched).
 * 2. Detects OS notification permission changes.
 * 3. Runs rolling-window schedule reconciliation.
 * 4. Persists last-known timezone, permission status, and reconciliation timestamp.
 */
export async function runReliabilityCheckAndReconcile(
  db,
  {
    adapter = expoNotificationAdapter,
    now = new Date(),
    currentTimezoneId = getDeviceTimezoneId(),
  } = {}
) {
  const nowUtc = now.toISOString();

  const [lastTzMeta, lastPermMeta] = await Promise.all([
    getMeta(db, LAST_TIMEZONE_META_KEY),
    getMeta(db, LAST_PERMISSION_META_KEY),
  ]);

  const previousTimezoneId = lastTzMeta?.value ?? null;
  const previousPermissionStatus = lastPermMeta?.value ?? null;

  const timezoneChanged =
    Boolean(previousTimezoneId) && previousTimezoneId !== currentTimezoneId;

  let fixedRecurrencesAdjusted = 0;
  if (timezoneChanged) {
    fixedRecurrencesAdjusted = await adjustFixedRecurrencesForTimezoneChange(
      db,
      currentTimezoneId,
      now
    );
  }

  let currentPermission = { status: 'undetermined', granted: false, canAskAgain: true };
  try {
    currentPermission = await adapter.getPermissionStatus();
  } catch {
    currentPermission = { status: 'denied', granted: false, canAskAgain: false };
  }

  const permissionChanged =
    Boolean(previousPermissionStatus) &&
    previousPermissionStatus !== currentPermission.status;

  const reconcileSummary = await reconcileAllSchedules(db, { adapter, now });

  await Promise.all([
    setMeta(db, LAST_TIMEZONE_META_KEY, currentTimezoneId),
    setMeta(db, LAST_PERMISSION_META_KEY, currentPermission.status),
    setMeta(db, LAST_RECONCILED_META_KEY, nowUtc),
  ]);

  return {
    currentTimezoneId,
    previousTimezoneId,
    timezoneChanged,
    fixedRecurrencesAdjusted,
    currentPermissionStatus: currentPermission.status,
    previousPermissionStatus,
    permissionChanged,
    reconciledAtUtc: nowUtc,
    reconcileSummary,
  };
}
