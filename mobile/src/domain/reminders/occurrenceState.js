export const OCCURRENCE_STATUSES = {
  PENDING: 'pending',
  ACKNOWLEDGED: 'acknowledged',
  COMPLETED: 'completed',
  SKIPPED: 'skipped',
  CANCELLED: 'cancelled',
  OVERDUE: 'overdue',
};

export const OCCURRENCE_STATUS_LABELS = {
  [OCCURRENCE_STATUSES.PENDING]: 'Pending',
  [OCCURRENCE_STATUSES.ACKNOWLEDGED]: 'Acknowledged',
  [OCCURRENCE_STATUSES.COMPLETED]: 'Completed',
  [OCCURRENCE_STATUSES.SKIPPED]: 'Skipped',
  [OCCURRENCE_STATUSES.CANCELLED]: 'Cancelled',
  [OCCURRENCE_STATUSES.OVERDUE]: 'Overdue',
};

/**
 * Acknowledgment is only applied once for a pending/overdue occurrence.
 * It NEVER completes the occurrence or reminder.
 */
export function canAcknowledgeOccurrence(occurrence) {
  if (!occurrence) {
    return true;
  }
  return (
    occurrence.status === OCCURRENCE_STATUSES.PENDING ||
    occurrence.status === OCCURRENCE_STATUSES.OVERDUE
  );
}

/**
 * Completion is idempotent: once completed, duplicate Complete actions
 * do not overwrite the original completed_at_utc timestamp.
 */
export function canCompleteOccurrence(occurrence) {
  if (!occurrence) {
    return true;
  }
  return occurrence.status !== OCCURRENCE_STATUSES.COMPLETED;
}
