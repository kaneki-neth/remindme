export const TASK_STATUSES = {
  PENDING: 'pending',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
  ARCHIVED: 'archived',
};

export const VALID_TASK_STATUSES = Object.values(TASK_STATUSES);

export const OPEN_TASK_STATUSES = [
  TASK_STATUSES.PENDING,
  TASK_STATUSES.IN_PROGRESS,
];

export const TASK_STATUS_LABELS = {
  [TASK_STATUSES.PENDING]: 'Pending',
  [TASK_STATUSES.IN_PROGRESS]: 'In Progress',
  [TASK_STATUSES.COMPLETED]: 'Completed',
  [TASK_STATUSES.CANCELLED]: 'Cancelled',
  [TASK_STATUSES.ARCHIVED]: 'Archived',
};
