export const REMINDER_STATUSES = {
  ACTIVE: 'active',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
  ARCHIVED: 'archived',
};

export const VALID_REMINDER_STATUSES = Object.values(REMINDER_STATUSES);

export const REMINDER_PRIORITIES = {
  LOW: 'low',
  NORMAL: 'normal',
  HIGH: 'high',
  URGENT: 'urgent',
};

export const VALID_REMINDER_PRIORITIES = Object.values(REMINDER_PRIORITIES);

export const PRIORITY_OPTIONS = [
  { value: REMINDER_PRIORITIES.LOW, label: 'Low' },
  { value: REMINDER_PRIORITIES.NORMAL, label: 'Normal' },
  { value: REMINDER_PRIORITIES.HIGH, label: 'High' },
  { value: REMINDER_PRIORITIES.URGENT, label: 'Urgent' },
];

export const PRIORITY_LABELS = {
  [REMINDER_PRIORITIES.LOW]: 'Low',
  [REMINDER_PRIORITIES.NORMAL]: 'Normal',
  [REMINDER_PRIORITIES.HIGH]: 'High',
  [REMINDER_PRIORITIES.URGENT]: 'Urgent',
};

export const STATUS_LABELS = {
  [REMINDER_STATUSES.ACTIVE]: 'Active',
  [REMINDER_STATUSES.COMPLETED]: 'Completed',
  [REMINDER_STATUSES.CANCELLED]: 'Cancelled',
  [REMINDER_STATUSES.ARCHIVED]: 'Archived',
};
