import { TASK_STATUSES } from '../../src/domain/tasks/constants';
import {
  canTransitionTaskStatus,
  getAvailableTaskTransitions,
  resolveCompletedAtForTransition,
} from '../../src/domain/tasks/stateTransitions';
import { validateTaskInput } from '../../src/domain/tasks/validation';

describe('task validation and status transitions', () => {
  test('validateTaskInput normalizes valid input and rejects missing title or bad priority', () => {
    const valid = validateTaskInput({
      title: '  Prepare tax documents  ',
      description: '  Gather receipts  ',
      priority: 'high',
      categoryId: 'cat-finance',
      dueAtUtc: '2026-12-30T10:00:00.000Z',
    });
    expect(valid.isValid).toBe(true);
    expect(valid.normalized).toEqual({
      title: 'Prepare tax documents',
      description: 'Gather receipts',
      priority: 'high',
      categoryId: 'cat-finance',
      dueAtUtc: '2026-12-30T10:00:00.000Z',
    });

    const invalid = validateTaskInput({ title: '   ', priority: 'extreme' });
    expect(invalid.isValid).toBe(false);
    expect(invalid.errors.title).toBeDefined();
    expect(invalid.errors.priority).toBeDefined();
  });

  test('canTransitionTaskStatus enforces valid lifecycle transitions', () => {
    expect(canTransitionTaskStatus(TASK_STATUSES.PENDING, TASK_STATUSES.IN_PROGRESS)).toBe(true);
    expect(canTransitionTaskStatus(TASK_STATUSES.IN_PROGRESS, TASK_STATUSES.COMPLETED)).toBe(true);
    expect(canTransitionTaskStatus(TASK_STATUSES.COMPLETED, TASK_STATUSES.PENDING)).toBe(true);
    expect(canTransitionTaskStatus(TASK_STATUSES.COMPLETED, TASK_STATUSES.ARCHIVED)).toBe(true);
    expect(canTransitionTaskStatus(TASK_STATUSES.ARCHIVED, TASK_STATUSES.PENDING)).toBe(true);

    // Invalid direct transitions
    expect(canTransitionTaskStatus(TASK_STATUSES.ARCHIVED, TASK_STATUSES.COMPLETED)).toBe(false);
    expect(canTransitionTaskStatus(TASK_STATUSES.COMPLETED, TASK_STATUSES.IN_PROGRESS)).toBe(false);
    expect(canTransitionTaskStatus(TASK_STATUSES.CANCELLED, TASK_STATUSES.COMPLETED)).toBe(false);

    // Idempotent self-transition
    expect(canTransitionTaskStatus(TASK_STATUSES.PENDING, TASK_STATUSES.PENDING)).toBe(true);
    expect(getAvailableTaskTransitions(TASK_STATUSES.PENDING)).toContain(
      TASK_STATUSES.IN_PROGRESS
    );
  });

  test('resolveCompletedAtForTransition sets, preserves, and clears completedAtUtc properly', () => {
    const nowUtc = '2026-12-24T12:00:00.000Z';
    const pendingTask = { status: TASK_STATUSES.PENDING, completedAtUtc: null };

    expect(
      resolveCompletedAtForTransition(pendingTask, TASK_STATUSES.COMPLETED, nowUtc)
    ).toBe(nowUtc);

    const completedTask = { status: TASK_STATUSES.COMPLETED, completedAtUtc: nowUtc };
    expect(
      resolveCompletedAtForTransition(completedTask, TASK_STATUSES.ARCHIVED, '2026-12-25T00:00:00.000Z')
    ).toBe(nowUtc);

    expect(
      resolveCompletedAtForTransition(completedTask, TASK_STATUSES.PENDING, '2026-12-25T00:00:00.000Z')
    ).toBeNull();
  });
});
