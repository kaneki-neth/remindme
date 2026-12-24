import { getDeviceTimezoneId, toUtcIsoString } from '../../utils/datetime';
import {
  REMINDER_PRIORITIES,
  VALID_REMINDER_PRIORITIES,
} from './constants';

export const TITLE_MAX_LENGTH = 200;
export const DESCRIPTION_MAX_LENGTH = 2000;

/**
 * Validates and normalizes user input for creating or updating a reminder.
 * Returns { isValid, errors, normalized }.
 */
export function validateReminderInput(input = {}) {
  const errors = {};

  const rawTitle = typeof input.title === 'string' ? input.title.trim() : '';
  if (!rawTitle) {
    errors.title = 'Title is required.';
  } else if (rawTitle.length > TITLE_MAX_LENGTH) {
    errors.title = `Title must be ${TITLE_MAX_LENGTH} characters or fewer.`;
  }

  let normalizedDescription = null;
  if (input.description !== null && input.description !== undefined) {
    if (typeof input.description !== 'string') {
      errors.description = 'Description must be text.';
    } else {
      const trimmed = input.description.trim();
      if (trimmed.length > DESCRIPTION_MAX_LENGTH) {
        errors.description = `Description must be ${DESCRIPTION_MAX_LENGTH} characters or fewer.`;
      } else {
        normalizedDescription = trimmed.length > 0 ? trimmed : null;
      }
    }
  }

  const priority = input.priority ?? REMINDER_PRIORITIES.NORMAL;
  if (!VALID_REMINDER_PRIORITIES.includes(priority)) {
    errors.priority = 'Priority must be low, normal, high, or urgent.';
  }

  let categoryId = null;
  if (input.categoryId !== null && input.categoryId !== undefined && input.categoryId !== '') {
    if (typeof input.categoryId !== 'string') {
      errors.categoryId = 'Category identifier must be a string.';
    } else {
      categoryId = input.categoryId.trim();
    }
  }

  let taskId = null;
  if (input.taskId !== null && input.taskId !== undefined && input.taskId !== '') {
    if (typeof input.taskId !== 'string') {
      errors.taskId = 'Task identifier must be a string.';
    } else {
      taskId = input.taskId.trim();
    }
  }

  const dueAtUtc = toUtcIsoString(input.dueAtUtc);
  if (dueAtUtc === undefined) {
    errors.dueAtUtc = 'Due date/time is invalid.';
  }

  let timezoneId = getDeviceTimezoneId();
  if (input.timezoneId !== undefined && input.timezoneId !== null && input.timezoneId !== '') {
    if (typeof input.timezoneId !== 'string' || !input.timezoneId.trim()) {
      errors.timezoneId = 'Timezone identifier must be a non-empty string.';
    } else {
      timezoneId = input.timezoneId.trim();
    }
  }

  const isValid = Object.keys(errors).length === 0;

  return {
    isValid,
    errors,
    normalized: isValid
      ? {
          title: rawTitle,
          description: normalizedDescription,
          priority,
          categoryId,
          taskId,
          dueAtUtc,
          timezoneId,
        }
      : null,
  };
}
