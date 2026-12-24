export const RECURRENCE_MODES = {
  FIXED_SCHEDULE: 'fixed_schedule',
  COMPLETION_BASED: 'completion_based',
};

export const RECURRENCE_FREQUENCIES = {
  DAILY: 'daily',
  WEEKLY: 'weekly',
  MONTHLY: 'monthly',
  YEARLY: 'yearly',
  INTERVAL: 'interval',
};

export const INTERVAL_UNITS = {
  MINUTES: 'minutes',
  HOURS: 'hours',
  DAYS: 'days',
  WEEKS: 'weeks',
  MONTHS: 'months',
};

export const REPEAT_END_CONDITIONS = {
  NONE: 'none',
  ACKNOWLEDGED: 'acknowledged',
  COMPLETED: 'completed',
  END_DATE: 'end_date',
  MAX_COUNT: 'max_count',
};

export const WEEKDAY_OPTIONS = [
  { value: 0, shortLabel: 'Sun', label: 'Sunday' },
  { value: 1, shortLabel: 'Mon', label: 'Monday' },
  { value: 2, shortLabel: 'Tue', label: 'Tuesday' },
  { value: 3, shortLabel: 'Wed', label: 'Wednesday' },
  { value: 4, shortLabel: 'Thu', label: 'Thursday' },
  { value: 5, shortLabel: 'Fri', label: 'Friday' },
  { value: 6, shortLabel: 'Sat', label: 'Saturday' },
];

export const RECURRENCE_MODE_OPTIONS = [
  { value: 'none', label: 'Does not repeat' },
  { value: RECURRENCE_MODES.FIXED_SCHEDULE, label: 'Fixed schedule' },
  { value: RECURRENCE_MODES.COMPLETION_BASED, label: 'After completion' },
];

export const FIXED_FREQUENCY_OPTIONS = [
  { value: RECURRENCE_FREQUENCIES.DAILY, label: 'Daily' },
  { value: RECURRENCE_FREQUENCIES.WEEKLY, label: 'Weekly' },
  { value: RECURRENCE_FREQUENCIES.MONTHLY, label: 'Monthly' },
  { value: RECURRENCE_FREQUENCIES.YEARLY, label: 'Yearly' },
];

export const COMPLETION_UNIT_OPTIONS = [
  { value: INTERVAL_UNITS.HOURS, label: 'Hours' },
  { value: INTERVAL_UNITS.DAYS, label: 'Days' },
  { value: INTERVAL_UNITS.WEEKS, label: 'Weeks' },
  { value: INTERVAL_UNITS.MONTHS, label: 'Months' },
];

export const REPEAT_END_CONDITION_OPTIONS = [
  {
    value: REPEAT_END_CONDITIONS.NONE,
    label: 'Once',
    explanation: 'Notify once at the due time and stop.',
  },
  {
    value: REPEAT_END_CONDITIONS.ACKNOWLEDGED,
    label: 'Until acknowledged',
    explanation:
      'Repeat on the chosen interval until you acknowledge. Acknowledging stops repeats without completing the reminder.',
  },
  {
    value: REPEAT_END_CONDITIONS.COMPLETED,
    label: 'Until completed',
    explanation:
      'Repeat on the chosen interval until you mark it complete. Acknowledging does not stop these repeats.',
  },
  {
    value: REPEAT_END_CONDITIONS.MAX_COUNT,
    label: 'Max repeats',
    explanation: 'Repeat on the chosen interval up to a maximum number of notifications.',
  },
];

export const REPEAT_INTERVAL_PRESETS = [
  { value: 5, unit: INTERVAL_UNITS.MINUTES, label: 'Every 5m' },
  { value: 15, unit: INTERVAL_UNITS.MINUTES, label: 'Every 15m' },
  { value: 20, unit: INTERVAL_UNITS.MINUTES, label: 'Every 20m' },
  { value: 30, unit: INTERVAL_UNITS.MINUTES, label: 'Every 30m' },
  { value: 60, unit: INTERVAL_UNITS.MINUTES, label: 'Every 1h' },
];
