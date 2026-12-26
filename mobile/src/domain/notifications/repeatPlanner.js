import { INTERVAL_UNITS, REPEAT_END_CONDITIONS } from '../recurrence/constants';
import { REMINDER_STATUSES } from '../reminders/constants';
import { OCCURRENCE_STATUSES } from '../reminders/occurrenceState';

export const DEFAULT_ROLLING_HORIZON_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const DEFAULT_MAX_GLOBAL_NOTIFICATIONS = 48; // Safe headroom under iOS 64 cap
export const DEFAULT_MAX_REPEATS_PER_OCCURRENCE = 12;

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;

function getRepeatIntervalMs(schedule) {
  if (!schedule?.intervalValue || schedule.intervalValue < 1) {
    return null;
  }
  if (schedule.intervalUnit === INTERVAL_UNITS.HOURS) {
    return schedule.intervalValue * MS_PER_HOUR;
  }
  return schedule.intervalValue * MS_PER_MINUTE;
}

/**
 * Plans all desired OS notification fire timestamps for a single reminder's
 * current occurrence within the rolling scheduling horizon.
 *
 * Enforces core semantics:
 * - Acknowledge stops `endCondition === 'acknowledged'` repeats, never completes.
 * - `endCondition === 'completed'` continues repeating even after acknowledgment.
 * - Completed or non-active reminders produce zero planned notifications.
 */
export function planNotificationsForReminder({
  reminder,
  occurrence = null,
  schedule = null,
  now = new Date(),
  horizonMs = DEFAULT_ROLLING_HORIZON_MS,
  maxRepeatsPerOccurrence = DEFAULT_MAX_REPEATS_PER_OCCURRENCE,
}) {
  if (!reminder || reminder.status !== REMINDER_STATUSES.ACTIVE || !reminder.dueAtUtc) {
    return [];
  }

  if (occurrence?.status === OCCURRENCE_STATUSES.COMPLETED) {
    return [];
  }

  const dueDate = new Date(reminder.dueAtUtc);
  if (Number.isNaN(dueDate.getTime())) {
    return [];
  }

  const nowMs = now.getTime();
  const horizonEndMs = nowMs + horizonMs;
  const endCondition = schedule?.endCondition ?? REPEAT_END_CONDITIONS.NONE;
  const isAcknowledged = occurrence?.status === OCCURRENCE_STATUSES.ACKNOWLEDGED;

  const planned = [];

  // Optional advance-notice alert (e.g., 3 days before due date)
  const advanceMinutes =
    Number.isInteger(reminder.advanceNoticeMinutes) && reminder.advanceNoticeMinutes > 0
      ? reminder.advanceNoticeMinutes
      : null;

  if (advanceMinutes) {
    const advanceMs = dueDate.getTime() - advanceMinutes * MS_PER_MINUTE;
    if (advanceMs > nowMs && advanceMs <= horizonEndMs) {
      if (!(isAcknowledged && endCondition === REPEAT_END_CONDITIONS.ACKNOWLEDGED)) {
        const advanceDate = new Date(advanceMs);
        planned.push({
          reminderId: reminder.id,
          occurrenceId: occurrence?.id ?? null,
          scheduleId: schedule?.id ?? null,
          fireAtDate: advanceDate,
          fireAtUtc: advanceDate.toISOString(),
          kind: 'advance',
        });
      }
    }
  }

  // Primary due notification
  if (dueDate.getTime() > nowMs && dueDate.getTime() <= horizonEndMs) {
    if (!(isAcknowledged && endCondition === REPEAT_END_CONDITIONS.ACKNOWLEDGED)) {
      planned.push({
        reminderId: reminder.id,
        occurrenceId: occurrence?.id ?? null,
        scheduleId: schedule?.id ?? null,
        fireAtDate: dueDate,
        fireAtUtc: dueDate.toISOString(),
        kind: 'primary',
      });
    }
  }

  // Repeat-until follow-up notifications
  if (endCondition === REPEAT_END_CONDITIONS.NONE) {
    return planned;
  }

  if (endCondition === REPEAT_END_CONDITIONS.ACKNOWLEDGED && isAcknowledged) {
    return planned;
  }

  const intervalMs = getRepeatIntervalMs(schedule);
  if (!intervalMs) {
    return planned;
  }

  const endsAtMs =
    endCondition === REPEAT_END_CONDITIONS.END_DATE && schedule?.endsAtUtc
      ? new Date(schedule.endsAtUtc).getTime()
      : null;

  // max_count counts total notifications including the initial due notification.
  const maxFollowUps =
    endCondition === REPEAT_END_CONDITIONS.MAX_COUNT && schedule?.maxOccurrences
      ? Math.max(0, Number(schedule.maxOccurrences) - 1)
      : Number.POSITIVE_INFINITY;

  // Find the first repeat index strictly after `nowMs`
  let firstIndex = 1;
  if (dueDate.getTime() <= nowMs) {
    firstIndex = Math.floor((nowMs - dueDate.getTime()) / intervalMs) + 1;
  }

  let queued = 0;
  for (
    let repeatIndex = firstIndex;
    repeatIndex <= maxFollowUps && queued < maxRepeatsPerOccurrence;
    repeatIndex += 1
  ) {
    const fireMs = dueDate.getTime() + repeatIndex * intervalMs;
    if (fireMs > horizonEndMs) {
      break;
    }
    if (endsAtMs !== null && !Number.isNaN(endsAtMs) && fireMs > endsAtMs) {
      break;
    }

    const fireAtDate = new Date(fireMs);
    planned.push({
      reminderId: reminder.id,
      occurrenceId: occurrence?.id ?? null,
      scheduleId: schedule?.id ?? null,
      fireAtDate,
      fireAtUtc: fireAtDate.toISOString(),
      kind: 'repeat',
    });
    queued += 1;
  }

  return planned;
}

export function formatRepeatSummary(schedule) {
  if (!schedule || !schedule.endCondition || schedule.endCondition === REPEAT_END_CONDITIONS.NONE) {
    return 'Notify once';
  }

  const interval = schedule.intervalValue ?? 15;
  const unit = schedule.intervalUnit === INTERVAL_UNITS.HOURS ? 'hour' : 'minute';
  const unitLabel = interval === 1 ? unit : `${unit}s`;

  switch (schedule.endCondition) {
    case REPEAT_END_CONDITIONS.ACKNOWLEDGED:
      return `Repeat every ${interval} ${unitLabel} until acknowledged`;
    case REPEAT_END_CONDITIONS.COMPLETED:
      return `Repeat every ${interval} ${unitLabel} until completed`;
    case REPEAT_END_CONDITIONS.MAX_COUNT:
      return `Repeat every ${interval} ${unitLabel} (max ${schedule.maxOccurrences ?? 1} alerts)`;
    case REPEAT_END_CONDITIONS.END_DATE:
      return `Repeat every ${interval} ${unitLabel} until end time`;
    default:
      return 'Notify once';
  }
}
