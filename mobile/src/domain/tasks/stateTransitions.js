import { TASK_STATUSES } from './constants';

const ALLOWED_TRANSITIONS = {
  [TASK_STATUSES.PENDING]: [
    TASK_STATUSES.IN_PROGRESS,
    TASK_STATUSES.COMPLETED,
    TASK_STATUSES.CANCELLED,
    TASK_STATUSES.ARCHIVED,
  ],
  [TASK_STATUSES.IN_PROGRESS]: [
    TASK_STATUSES.PENDING,
    TASK_STATUSES.COMPLETED,
    TASK_STATUSES.CANCELLED,
    TASK_STATUSES.ARCHIVED,
  ],
  [TASK_STATUSES.COMPLETED]: [
    TASK_STATUSES.PENDING,
    TASK_STATUSES.ARCHIVED,
  ],
  [TASK_STATUSES.CANCELLED]: [
    TASK_STATUSES.PENDING,
    TASK_STATUSES.ARCHIVED,
  ],
  [TASK_STATUSES.ARCHIVED]: [
    TASK_STATUSES.PENDING,
  ],
};

export function canTransitionTaskStatus(fromStatus, toStatus) {
  if (!fromStatus || !toStatus) {
    return false;
  }
  if (fromStatus === toStatus) {
    return true;
  }
  const allowed = ALLOWED_TRANSITIONS[fromStatus];
  return Array.isArray(allowed) && allowed.includes(toStatus);
}

export function getAvailableTaskTransitions(status) {
  return ALLOWED_TRANSITIONS[status] ?? [];
}

/**
 * Computes the `completedAtUtc` value when transitioning a task's status.
 * Sets timestamp on entering `completed`, preserves it when archiving a completed
 * task, and clears it when reopening to `pending` or `in_progress`.
 */
export function resolveCompletedAtForTransition(currentTask, nextStatus, nowUtc) {
  if (nextStatus === TASK_STATUSES.COMPLETED) {
    return currentTask?.completedAtUtc ?? nowUtc;
  }
  if (nextStatus === TASK_STATUSES.PENDING || nextStatus === TASK_STATUSES.IN_PROGRESS) {
    return null;
  }
  return currentTask?.completedAtUtc ?? null;
}
