import {
  validateRecurrenceInput,
  validateRepeatConfigInput,
} from '../../domain/recurrence/validation';
import { REPEAT_END_CONDITIONS } from '../../domain/recurrence/constants';
import { REMINDER_STATUSES } from '../../domain/reminders/constants';
import { validateReminderInput } from '../../domain/reminders/validation';
import {
  deleteRecurrenceRuleForReminder,
  upsertRecurrenceRule,
} from '../../repositories/recurrenceRuleRepository';
import {
  getReminderById,
  insertReminder,
  softDeleteReminder,
  updateReminderRecord,
  updateReminderStatus,
} from '../../repositories/reminderRepository';
import { getPrimaryScheduleForReminder } from '../../repositories/scheduleRepository';
import { expoNotificationAdapter } from '../../services/notifications/expoNotificationAdapter';
import { generateUuid } from '../../utils/uuid';
import { cancelActiveSnoozesForReminder } from '../notifications/actions';
import { reconcileReminderNotifications } from '../notifications/reconciler';
import {
  cancelSchedulesForReminder,
  saveScheduleConfigForReminder,
  syncOneTimeScheduleForReminder,
} from '../notifications/scheduler';

export class ValidationError extends Error {
  constructor(errors) {
    super('Reminder input validation failed.');
    this.name = 'ValidationError';
    this.errors = errors;
  }
}

async function syncReminderScheduling(db, reminder, repeatConfig, adapter) {
  const hasRepeats =
    repeatConfig && repeatConfig.endCondition !== REPEAT_END_CONDITIONS.NONE;
  const hasAdvanceNotice =
    Number.isInteger(reminder?.advanceNoticeMinutes) &&
    reminder.advanceNoticeMinutes > 0;

  if (hasRepeats || hasAdvanceNotice) {
    if (repeatConfig) {
      await saveScheduleConfigForReminder(db, reminder, repeatConfig);
    }
    await reconcileReminderNotifications(db, reminder.id, { adapter });
    return;
  }

  if (repeatConfig) {
    await saveScheduleConfigForReminder(db, reminder, repeatConfig);
  }
  await syncOneTimeScheduleForReminder(db, reminder, adapter);
}

export async function createReminder(db, input, { adapter = expoNotificationAdapter } = {}) {
  const { isValid, errors, normalized } = validateReminderInput(input);
  const recurrenceResult = validateRecurrenceInput(input?.recurrence, {
    dueAtUtc: normalized?.dueAtUtc ?? null,
    timezoneId: normalized?.timezoneId ?? null,
  });
  const repeatResult = validateRepeatConfigInput(input?.repeatConfig, {
    dueAtUtc: normalized?.dueAtUtc ?? null,
  });

  const combinedErrors = {
    ...errors,
    ...recurrenceResult.errors,
    ...repeatResult.errors,
  };

  if (!isValid || !recurrenceResult.isValid || !repeatResult.isValid) {
    throw new ValidationError(combinedErrors);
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

  if (recurrenceResult.normalized) {
    await upsertRecurrenceRule(db, {
      id: generateUuid(),
      reminderId: created.id,
      ...recurrenceResult.normalized,
      createdAtUtc: nowUtc,
      updatedAtUtc: nowUtc,
    });
  }

  await syncReminderScheduling(
    db,
    created,
    input?.repeatConfig ? repeatResult.normalized : null,
    adapter
  );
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
  const recurrenceResult = validateRecurrenceInput(input?.recurrence, {
    dueAtUtc: normalized?.dueAtUtc ?? null,
    timezoneId: normalized?.timezoneId ?? null,
  });
  const repeatResult = validateRepeatConfigInput(input?.repeatConfig, {
    dueAtUtc: normalized?.dueAtUtc ?? null,
  });

  const combinedErrors = {
    ...errors,
    ...recurrenceResult.errors,
    ...repeatResult.errors,
  };

  if (!isValid || !recurrenceResult.isValid || !repeatResult.isValid) {
    throw new ValidationError(combinedErrors);
  }

  const updatedAtUtc = new Date().toISOString();
  const updated = await updateReminderRecord(db, id, {
    ...normalized,
    updatedAtUtc,
  });

  if (updated) {
    if (input?.recurrence !== undefined) {
      if (recurrenceResult.normalized) {
        await upsertRecurrenceRule(db, {
          id: generateUuid(),
          reminderId: updated.id,
          ...recurrenceResult.normalized,
          createdAtUtc: updatedAtUtc,
          updatedAtUtc: updatedAtUtc,
        });
      } else {
        await deleteRecurrenceRuleForReminder(db, updated.id);
      }
    }

    await syncReminderScheduling(
      db,
      updated,
      input?.repeatConfig !== undefined ? repeatResult.normalized : null,
      adapter
    );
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

  const existingSchedule =
    typeof db?.getFirstAsync === 'function'
      ? await getPrimaryScheduleForReminder(db, updated.id)
      : null;

  if (existingSchedule && existingSchedule.endCondition !== REPEAT_END_CONDITIONS.NONE) {
    await reconcileReminderNotifications(db, updated.id, { adapter });
  } else {
    await syncOneTimeScheduleForReminder(db, updated, adapter);
  }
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
