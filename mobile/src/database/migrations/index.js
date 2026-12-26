import { migration001 } from './001_initial_foundation';
import { migration002 } from './002_reminders_and_categories';
import { migration003 } from './003_notification_schedules_and_events';
import { migration004 } from './004_occurrences_and_snoozes';
import { migration005 } from './005_recurrence_and_repeat_rules';
import { migration006 } from './006_tasks_and_reminder_link';
import { migration007 } from './007_reminder_types_and_payment_history';

/**
 * Ordered list of database migrations.
 * Never edit an already-released migration; always append a new version.
 */
export const MIGRATIONS = [
  migration001,
  migration002,
  migration003,
  migration004,
  migration005,
  migration006,
  migration007,
];
