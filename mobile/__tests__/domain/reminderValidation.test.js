import {
  DESCRIPTION_MAX_LENGTH,
  TITLE_MAX_LENGTH,
  validateReminderInput,
} from '../../src/domain/reminders/validation';

describe('validateReminderInput', () => {
  test('normalizes valid input with defaults', () => {
    const result = validateReminderInput({
      title: '  Pay electricity bill  ',
      description: '  Due before Friday  ',
      dueAtUtc: '2026-12-25T08:00:00.000Z',
      timezoneId: 'Asia/Manila',
    });

    expect(result.isValid).toBe(true);
    expect(result.errors).toEqual({});
    expect(result.normalized).toEqual({
      title: 'Pay electricity bill',
      description: 'Due before Friday',
      priority: 'normal',
      categoryId: null,
      taskId: null,
      dueAtUtc: '2026-12-25T08:00:00.000Z',
      timezoneId: 'Asia/Manila',
    });
  });

  test('converts empty optional description and dueAtUtc to null', () => {
    const result = validateReminderInput({
      title: 'Call dentist',
      description: '   ',
      dueAtUtc: '',
      categoryId: '',
    });

    expect(result.isValid).toBe(true);
    expect(result.normalized.description).toBeNull();
    expect(result.normalized.dueAtUtc).toBeNull();
    expect(result.normalized.categoryId).toBeNull();
  });

  test('rejects blank title', () => {
    const result = validateReminderInput({ title: '   ' });

    expect(result.isValid).toBe(false);
    expect(result.errors.title).toMatch(/required/i);
    expect(result.normalized).toBeNull();
  });

  test('rejects title and description exceeding max length', () => {
    const result = validateReminderInput({
      title: 'a'.repeat(TITLE_MAX_LENGTH + 1),
      description: 'b'.repeat(DESCRIPTION_MAX_LENGTH + 1),
    });

    expect(result.isValid).toBe(false);
    expect(result.errors.title).toMatch(/200/);
    expect(result.errors.description).toMatch(/2000/);
  });

  test('rejects invalid priority and invalid due date', () => {
    const result = validateReminderInput({
      title: 'Valid title',
      priority: 'super_urgent',
      dueAtUtc: 'not-a-date',
    });

    expect(result.isValid).toBe(false);
    expect(result.errors.priority).toBeDefined();
    expect(result.errors.dueAtUtc).toBeDefined();
  });
});
