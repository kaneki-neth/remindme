import { TASK_STATUSES } from '../../src/domain/tasks/constants';
import {
  createTask,
  deleteTask,
  InvalidTaskTransitionError,
  TaskValidationError,
  transitionTaskStatus,
  updateTask,
} from '../../src/features/tasks/useCases';
import * as reminderRepository from '../../src/repositories/reminderRepository';
import * as taskRepository from '../../src/repositories/taskRepository';

jest.mock('expo-crypto', () => ({
  randomUUID: jest.fn(() => '22222222-2222-4222-8222-222222222222'),
}));

describe('task use cases', () => {
  const fakeDb = {};

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('createTask creates a standalone pending task without requiring a reminder', async () => {
    const insertSpy = jest
      .spyOn(taskRepository, 'insertTask')
      .mockImplementation(async (_db, task) => task);

    const created = await createTask(fakeDb, {
      title: '  Buy groceries  ',
      priority: 'high',
    });

    expect(insertSpy).toHaveBeenCalledTimes(1);
    expect(created.id).toBe('22222222-2222-4222-8222-222222222222');
    expect(created.title).toBe('Buy groceries');
    expect(created.status).toBe(TASK_STATUSES.PENDING);
    expect(created.completedAtUtc).toBeNull();
  });

  test('createTask rejects invalid input with TaskValidationError', async () => {
    await expect(createTask(fakeDb, { title: '' })).rejects.toThrow(TaskValidationError);
  });

  test('transitionTaskStatus updates status, sets completedAtUtc, and rejects invalid transitions', async () => {
    const now = new Date('2026-12-24T12:00:00.000Z');
    jest.spyOn(taskRepository, 'getTaskById').mockResolvedValue({
      id: 'task-1',
      title: 'Write docs',
      status: TASK_STATUSES.PENDING,
      completedAtUtc: null,
    });
    const updateStatusSpy = jest
      .spyOn(taskRepository, 'updateTaskStatus')
      .mockImplementation(async (_db, id, status, { completedAtUtc, updatedAtUtc }) => ({
        id,
        status,
        completedAtUtc,
        updatedAtUtc,
      }));

    const result = await transitionTaskStatus(
      fakeDb,
      'task-1',
      TASK_STATUSES.COMPLETED,
      { now }
    );

    expect(result.changed).toBe(true);
    expect(result.task.status).toBe(TASK_STATUSES.COMPLETED);
    expect(result.task.completedAtUtc).toBe('2026-12-24T12:00:00.000Z');
    expect(updateStatusSpy).toHaveBeenCalledTimes(1);

    // Invalid transition from archived -> completed
    jest.spyOn(taskRepository, 'getTaskById').mockResolvedValue({
      id: 'task-1',
      title: 'Write docs',
      status: TASK_STATUSES.ARCHIVED,
      completedAtUtc: null,
    });

    await expect(
      transitionTaskStatus(fakeDb, 'task-1', TASK_STATUSES.COMPLETED, { now })
    ).rejects.toThrow(InvalidTaskTransitionError);
  });

  test('updateTask validates and updates task fields', async () => {
    jest.spyOn(taskRepository, 'getTaskById').mockResolvedValue({
      id: 'task-1',
      title: 'Old',
      status: TASK_STATUSES.PENDING,
    });
    const updateSpy = jest
      .spyOn(taskRepository, 'updateTaskRecord')
      .mockImplementation(async (_db, id, fields) => ({ id, ...fields }));

    const updated = await updateTask(fakeDb, 'task-1', {
      title: 'Updated task',
      priority: 'urgent',
    });

    expect(updateSpy).toHaveBeenCalledTimes(1);
    expect(updated.title).toBe('Updated task');
    expect(updated.priority).toBe('urgent');
  });

  test('deleteTask unlinks associated reminders before soft-deleting the task', async () => {
    const unlinkSpy = jest
      .spyOn(reminderRepository, 'unlinkRemindersForTask')
      .mockResolvedValue();
    const deleteSpy = jest
      .spyOn(taskRepository, 'softDeleteTask')
      .mockResolvedValue(true);

    await expect(deleteTask(fakeDb, 'task-1')).resolves.toBe(true);
    expect(unlinkSpy).toHaveBeenCalledTimes(1);
    expect(deleteSpy).toHaveBeenCalledTimes(1);
  });
});
