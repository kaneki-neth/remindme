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
      reminderType: 'general',
      typeMetadata: null,
      advanceNoticeMinutes: null,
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

  test('validates and normalizes bill and subscription metadata and advance notice', () => {
    const billResult = validateReminderInput({
      title: 'Electricity Bill',
      reminderType: 'bill',
      advanceNoticeMinutes: 4320,
      typeMetadata: {
        provider: '  Meralco  ',
        amount: '3,250.50',
        currency: 'php',
        isVariableAmount: true,
        accountReference: ' 1234-5678 ',
        autoPay: false,
      },
    });

    expect(billResult.isValid).toBe(true);
    expect(billResult.normalized.reminderType).toBe('bill');
    expect(billResult.normalized.advanceNoticeMinutes).toBe(4320);
    expect(billResult.normalized.typeMetadata).toEqual({
      provider: 'Meralco',
      amount: 3250.5,
      currency: 'PHP',
      isVariableAmount: true,
      accountReference: '1234-5678',
      autoPay: false,
    });

    const invalidBill = validateReminderInput({
      title: 'Bad bill',
      reminderType: 'bill',
      advanceNoticeMinutes: -5,
      typeMetadata: { amount: '-100' },
    });
    expect(invalidBill.isValid).toBe(false);
    expect(invalidBill.errors.amount).toBeDefined();
    expect(invalidBill.errors.advanceNoticeMinutes).toBeDefined();
  });

  test('validates birthday origin year and medication refill count', () => {
    const bday = validateReminderInput({
      title: "Mom's Birthday",
      reminderType: 'birthday',
      typeMetadata: {
        personName: 'Mom',
        originYear: '1970',
        eventKind: 'birthday',
      },
    });
    expect(bday.isValid).toBe(true);
    expect(bday.normalized.typeMetadata).toEqual({
      personName: 'Mom',
      originYear: 1970,
      eventKind: 'birthday',
    });

    const badBday = validateReminderInput({
      title: 'Bad Birthday',
      reminderType: 'birthday',
      typeMetadata: { originYear: '1800' },
    });
    expect(badBday.isValid).toBe(false);
    expect(badBday.errors.originYear).toBeDefined();

    const med = validateReminderInput({
      title: 'Vitamins',
      reminderType: 'medication',
      typeMetadata: { dosage: '500mg', refillCount: '15' },
    });
    expect(med.isValid).toBe(true);
    expect(med.normalized.typeMetadata.refillCount).toBe(15);
  });
});
