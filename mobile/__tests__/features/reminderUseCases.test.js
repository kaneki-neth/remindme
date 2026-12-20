import { REMINDER_STATUSES } from '../../src/domain/reminders/constants';
import {
  archiveReminder,
  createReminder,
  deleteReminder,
  unarchiveReminder,
  updateReminder,
  ValidationError,
} from '../../src/features/reminders/useCases';
import * as reminderRepository from '../../src/repositories/reminderRepository';

jest.mock('expo-crypto', () => ({
  randomUUID: jest.fn(() => '11111111-1111-4111-8111-111111111111'),
}));

describe('reminder use cases', () => {
  const fakeDb = {};

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('createReminder validates input, generates UUID, and inserts active reminder', async () => {
    const insertSpy = jest
      .spyOn(reminderRepository, 'insertReminder')
      .mockImplementation(async (_db, reminder) => reminder);

    const created = await createReminder(fakeDb, {
      title: '  Renew passport  ',
      priority: 'high',
      timezoneId: 'Asia/Manila',
    });

    expect(insertSpy).toHaveBeenCalledTimes(1);
    expect(created.id).toBe('11111111-1111-4111-8111-111111111111');
    expect(created.title).toBe('Renew passport');
    expect(created.status).toBe(REMINDER_STATUSES.ACTIVE);
    expect(created.priority).toBe('high');
  });

  test('createReminder throws ValidationError for invalid input', async () => {
    const insertSpy = jest.spyOn(reminderRepository, 'insertReminder');

    await expect(createReminder(fakeDb, { title: '' })).rejects.toThrow(ValidationError);
    expect(insertSpy).not.toHaveBeenCalled();
  });

  test('updateReminder checks existence and updates validated fields', async () => {
    jest.spyOn(reminderRepository, 'getReminderById').mockResolvedValue({
      id: 'rem-1',
      title: 'Old title',
    });
    const updateSpy = jest
      .spyOn(reminderRepository, 'updateReminderRecord')
      .mockImplementation(async (_db, id, fields) => ({ id, ...fields }));

    const updated = await updateReminder(fakeDb, 'rem-1', {
      title: 'New title',
      priority: 'urgent',
      timezoneId: 'UTC',
    });

    expect(updateSpy).toHaveBeenCalledTimes(1);
    expect(updated.title).toBe('New title');
    expect(updated.priority).toBe('urgent');
  });

  test('archiveReminder, unarchiveReminder, and deleteReminder delegate to repository', async () => {
    jest
      .spyOn(reminderRepository, 'updateReminderStatus')
      .mockImplementation(async (_db, id, status) => ({ id, status }));
    jest.spyOn(reminderRepository, 'softDeleteReminder').mockResolvedValue(true);

    const archived = await archiveReminder(fakeDb, 'rem-1');
    expect(archived.status).toBe(REMINDER_STATUSES.ARCHIVED);

    const restored = await unarchiveReminder(fakeDb, 'rem-1');
    expect(restored.status).toBe(REMINDER_STATUSES.ACTIVE);

    await expect(deleteReminder(fakeDb, 'rem-1')).resolves.toBe(true);
  });
});
