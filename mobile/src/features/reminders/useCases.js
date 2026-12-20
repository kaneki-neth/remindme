import { REMINDER_STATUSES } from '../../domain/reminders/constants';
import { validateReminderInput } from '../../domain/reminders/validation';
import {
  getReminderById,
  insertReminder,
  softDeleteReminder,
  updateReminderRecord,
  updateReminderStatus,
} from '../../repositories/reminderRepository';
import { generateUuid } from '../../utils/uuid';

export class ValidationError extends Error {
  constructor(errors) {
    super('Reminder input validation failed.');
    this.name = 'ValidationError';
    this.errors = errors;
  }
}

export async function createReminder(db, input) {
  const { isValid, errors, normalized } = validateReminderInput(input);
  if (!isValid) {
    throw new ValidationError(errors);
  }

  const nowUtc = new Date().toISOString();
  const reminder = {
    id: generateUuid(),
    ...normalized,
    status: REMINDER_STATUSES.ACTIVE,
    createdAtUtc: nowUtc,
    updatedAtUtc: nowUtc,
  };

  return insertReminder(db, reminder);
}

export async function updateReminder(db, id, input) {
  const existing = await getReminderById(db, id);
  if (!existing) {
    throw new Error('Reminder not found.');
  }

  const { isValid, errors, normalized } = validateReminderInput(input);
  if (!isValid) {
    throw new ValidationError(errors);
  }

  const updatedAtUtc = new Date().toISOString();
  return updateReminderRecord(db, id, {
    ...normalized,
    updatedAtUtc,
  });
}

export async function archiveReminder(db, id) {
  const updatedAtUtc = new Date().toISOString();
  const updated = await updateReminderStatus(db, id, REMINDER_STATUSES.ARCHIVED, updatedAtUtc);
  if (!updated) {
    throw new Error('Reminder not found.');
  }
  return updated;
}

export async function unarchiveReminder(db, id) {
  const updatedAtUtc = new Date().toISOString();
  const updated = await updateReminderStatus(db, id, REMINDER_STATUSES.ACTIVE, updatedAtUtc);
  if (!updated) {
    throw new Error('Reminder not found.');
  }
  return updated;
}

export async function deleteReminder(db, id) {
  const deletedAtUtc = new Date().toISOString();
  const deleted = await softDeleteReminder(db, id, deletedAtUtc);
  if (!deleted) {
    throw new Error('Reminder not found.');
  }
  return true;
}
