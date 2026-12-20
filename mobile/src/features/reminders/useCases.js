import { REMINDER_STATUSES } from '../../domain/reminders/constants';
import { validateReminderInput } from '../../domain/reminders/validation';
import {
  getReminderById,
  insertReminder,
  softDeleteReminder,
  updateReminderRecord,
  updateReminderStatus,
} from '../../repositories/reminderRepository';
import { expoNotificationAdapter } from '../../services/notifications/expoNotificationAdapter';
import { generateUuid } from '../../utils/uuid';
import { cancelActiveSnoozesForReminder } from '../notifications/actions';
import {
  cancelSchedulesForReminder,
  syncOneTimeScheduleForReminder,
} from '../notifications/scheduler';

export class ValidationError extends Error {
  constructor(errors) {
    super('Reminder input validation failed.');
    this.name = 'ValidationError';
    this.errors = errors;
  }
}

export async function createReminder(db, input, { adapter = expoNotificationAdapter } = {}) {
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

  const created = await insertReminder(db, reminder);
  await syncOneTimeScheduleForReminder(db, created, adapter);
  return created;
}

export async function updateReminder(
  db,
  id,
  input,
  { adapter = expoNotificationAdapter } = {}
) {
  const existing = await getReminderById(db, id);
  if (!existing) {
    throw new Error('Reminder not found.');
  }

  const { isValid, errors, normalized } = validateReminderInput(input);
  if (!isValid) {
    throw new ValidationError(errors);
  }

  const updatedAtUtc = new Date().toISOString();
  const updated = await updateReminderRecord(db, id, {
    ...normalized,
    updatedAtUtc,
  });

  if (updated) {
    await syncOneTimeScheduleForReminder(db, updated, adapter);
  }

  return updated;
}

export async function archiveReminder(db, id, { adapter = expoNotificationAdapter } = {}) {
  const updatedAtUtc = new Date().toISOString();
  const updated = await updateReminderStatus(db, id, REMINDER_STATUSES.ARCHIVED, updatedAtUtc);
  if (!updated) {
    throw new Error('Reminder not found.');
  }

  await cancelSchedulesForReminder(db, id, adapter, 'Reminder archived.');
  await cancelActiveSnoozesForReminder(db, id, adapter, 'Reminder archived.');
  return updated;
}

export async function unarchiveReminder(db, id, { adapter = expoNotificationAdapter } = {}) {
  const updatedAtUtc = new Date().toISOString();
  const updated = await updateReminderStatus(db, id, REMINDER_STATUSES.ACTIVE, updatedAtUtc);
  if (!updated) {
    throw new Error('Reminder not found.');
  }

  await syncOneTimeScheduleForReminder(db, updated, adapter);
  return updated;
}

export async function deleteReminder(db, id, { adapter = expoNotificationAdapter } = {}) {
  await cancelSchedulesForReminder(db, id, adapter, 'Reminder deleted.');
  await cancelActiveSnoozesForReminder(db, id, adapter, 'Reminder deleted.');

  const deletedAtUtc = new Date().toISOString();
  const deleted = await softDeleteReminder(db, id, deletedAtUtc);
  if (!deleted) {
    throw new Error('Reminder not found.');
  }
  return true;
}
