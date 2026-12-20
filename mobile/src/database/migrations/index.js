import { migration001 } from './001_initial_foundation';
import { migration002 } from './002_reminders_and_categories';

/**
 * Ordered list of database migrations.
 * Never edit an already-released migration; always append a new version.
 */
export const MIGRATIONS = [migration001, migration002];
