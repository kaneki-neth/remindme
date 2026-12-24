import { TASK_STATUSES } from '../../domain/tasks/constants';
import {
  canTransitionTaskStatus,
  resolveCompletedAtForTransition,
} from '../../domain/tasks/stateTransitions';
import { validateTaskInput } from '../../domain/tasks/validation';
import { unlinkRemindersForTask } from '../../repositories/reminderRepository';
import {
  getTaskById,
  insertTask,
  softDeleteTask,
  updateTaskRecord,
  updateTaskStatus,
} from '../../repositories/taskRepository';
import { generateUuid } from '../../utils/uuid';

export class TaskValidationError extends Error {
  constructor(errors) {
    super('Task input validation failed.');
    this.name = 'TaskValidationError';
    this.errors = errors;
  }
}

export class InvalidTaskTransitionError extends Error {
  constructor(fromStatus, toStatus) {
    super(`Cannot transition task from "${fromStatus}" to "${toStatus}".`);
    this.name = 'InvalidTaskTransitionError';
    this.fromStatus = fromStatus;
    this.toStatus = toStatus;
  }
}

export async function createTask(db, input, { now = new Date() } = {}) {
  const { isValid, errors, normalized } = validateTaskInput(input);
  if (!isValid) {
    throw new TaskValidationError(errors);
  }

  const nowUtc = now.toISOString();
  const task = {
    id: generateUuid(),
    ...normalized,
    status: TASK_STATUSES.PENDING,
    completedAtUtc: null,
    createdAtUtc: nowUtc,
    updatedAtUtc: nowUtc,
  };

  return insertTask(db, task);
}

export async function updateTask(db, id, input, { now = new Date() } = {}) {
  const existing = await getTaskById(db, id);
  if (!existing) {
    throw new Error('Task not found.');
  }

  const { isValid, errors, normalized } = validateTaskInput(input);
  if (!isValid) {
    throw new TaskValidationError(errors);
  }

  const updatedAtUtc = now.toISOString();
  return updateTaskRecord(db, id, {
    ...normalized,
    updatedAtUtc,
  });
}

export async function transitionTaskStatus(db, id, nextStatus, { now = new Date() } = {}) {
  const existing = await getTaskById(db, id);
  if (!existing) {
    throw new Error('Task not found.');
  }

  if (!canTransitionTaskStatus(existing.status, nextStatus)) {
    throw new InvalidTaskTransitionError(existing.status, nextStatus);
  }

  if (existing.status === nextStatus) {
    return { task: existing, changed: false };
  }

  const nowUtc = now.toISOString();
  const completedAtUtc = resolveCompletedAtForTransition(existing, nextStatus, nowUtc);
  const updated = await updateTaskStatus(db, id, nextStatus, {
    completedAtUtc,
    updatedAtUtc: nowUtc,
  });

  return { task: updated ?? existing, changed: true };
}

/**
 * Soft-deletes a task and unlinks any reminders associated with it
 * (reminders remain intact and standalone).
 */
export async function deleteTask(db, id, { now = new Date() } = {}) {
  const nowUtc = now.toISOString();
  await unlinkRemindersForTask(db, id, nowUtc);
  const deleted = await softDeleteTask(db, id, nowUtc);
  if (!deleted) {
    throw new Error('Task not found.');
  }
  return true;
}
