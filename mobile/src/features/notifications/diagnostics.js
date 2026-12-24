import { Platform } from 'react-native';
import { DEFAULT_MAX_GLOBAL_NOTIFICATIONS } from '../../domain/notifications/repeatPlanner';
import { REMINDER_STATUSES } from '../../domain/reminders/constants';
import { getMeta } from '../../repositories/appMetaRepository';
import {
  listRecentEventsByType,
  NOTIFICATION_EVENT_TYPES,
} from '../../repositories/notificationEventRepository';
import { listReminders } from '../../repositories/reminderRepository';
import {
  listScheduledNotifications,
  SCHEDULED_NOTIFICATION_STATUSES,
} from '../../repositories/scheduledNotificationRepository';
import { expoNotificationAdapter } from '../../services/notifications/expoNotificationAdapter';
import { getDeviceTimezoneId } from '../../utils/datetime';
import {
  LAST_RECONCILED_META_KEY,
  LAST_TIMEZONE_META_KEY,
} from './reliability';

/**
 * Collects a diagnostic snapshot comparing local SQLite scheduling state
 * against OS-pending notifications, timezone state, permissions, and recent
 * scheduling failures.
 */
export async function collectNotificationDiagnostics(
  db,
  {
    adapter = expoNotificationAdapter,
    currentTimezoneId = getDeviceTimezoneId(),
  } = {}
) {
  const [
    permission,
    activeReminders,
    trackedScheduled,
    osPendingRaw,
    lastTzMeta,
    lastReconciledMeta,
    recentFailures,
  ] = await Promise.all([
    adapter.getPermissionStatus().catch(() => ({
      status: 'undetermined',
      granted: false,
      canAskAgain: true,
    })),
    listReminders(db, { status: REMINDER_STATUSES.ACTIVE }),
    listScheduledNotifications(db, {
      status: SCHEDULED_NOTIFICATION_STATUSES.SCHEDULED,
    }),
    adapter.listPending ? adapter.listPending().catch(() => []) : Promise.resolve([]),
    getMeta(db, LAST_TIMEZONE_META_KEY),
    getMeta(db, LAST_RECONCILED_META_KEY),
    listRecentEventsByType(db, NOTIFICATION_EVENT_TYPES.SCHEDULING_FAILED, {
      limit: 5,
    }),
  ]);

  const osPending = Array.isArray(osPendingRaw) ? osPendingRaw : [];
  const osPendingIds = new Set(osPending.map((n) => n?.identifier).filter(Boolean));
  const trackedIds = new Set(
    trackedScheduled.map((n) => n.deviceNotificationId).filter(Boolean)
  );

  // Detect drift: tracked notifications missing from OS, or OS notifications not tracked locally (excluding snoozes)
  let missingFromOsCount = 0;
  for (const id of trackedIds) {
    if (!osPendingIds.has(id)) {
      missingFromOsCount += 1;
    }
  }

  let untrackedInOsCount = 0;
  for (const pending of osPending) {
    const id = pending?.identifier;
    const data = pending?.content?.data;
    if (id && data?.reminderId && !data?.isSnooze && !trackedIds.has(id)) {
      untrackedInOsCount += 1;
    }
  }

  const lastKnownTimezoneId = lastTzMeta?.value ?? null;
  const timezoneDrift =
    Boolean(lastKnownTimezoneId) && lastKnownTimezoneId !== currentTimezoneId;
  const hasDrift =
    missingFromOsCount > 0 || untrackedInOsCount > 0 || timezoneDrift;

  return {
    platform: Platform.OS,
    permission,
    currentTimezoneId,
    lastKnownTimezoneId,
    timezoneDrift,
    lastReconciledAtUtc: lastReconciledMeta?.value ?? null,
    activeReminderCount: activeReminders.length,
    dbTrackedScheduledCount: trackedScheduled.length,
    osPendingCount: osPending.length,
    globalCap: DEFAULT_MAX_GLOBAL_NOTIFICATIONS,
    missingFromOsCount,
    untrackedInOsCount,
    hasDrift,
    recentFailures,
  };
}
