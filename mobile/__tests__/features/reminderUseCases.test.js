import { REMINDER_STATUSES } from '../../src/domain/reminders/constants';
import * as notificationActions from '../../src/features/notifications/actions';
import * as notificationScheduler from '../../src/features/notifications/scheduler';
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
  const mockAdapter = {
    getPermissionStatus: jest.fn(),
    scheduleOneTime: jest.fn(),
    cancel: jest.fn(),
  };

  let syncSpy;
  let cancelSpy;
  let cancelSnoozeSpy;

  beforeEach(() => {
    syncSpy = jest
      .spyOn(notificationScheduler, 'syncOneTimeScheduleForReminder')
      .mockResolvedValue(null);
    cancelSpy = jest
      .spyOn(notificationScheduler, 'cancelSchedulesForReminder')
      .mockResolvedValue();
    cancelSnoozeSpy = jest
      .spyOn(notificationActions, 'cancelActiveSnoozesForReminder')
      .mockResolvedValue();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('createReminder validates input, inserts active reminder, and syncs notification schedule', async () => {
    const insertSpy = jest
      .spyOn(reminderRepository, 'insertReminder')
      .mockImplementation(async (_db, reminder) => reminder);

    const created = await createReminder(
      fakeDb,
      {
        title: '  Renew passport  ',
        priority: 'high',
        timezoneId: 'Asia/Manila',
      },
      { adapter: mockAdapter }
    );

    expect(insertSpy).toHaveBeenCalledTimes(1);
    expect(syncSpy).toHaveBeenCalledWith(fakeDb, created, mockAdapter);
    expect(created.id).toBe('11111111-1111-4111-8111-111111111111');
    expect(created.title).toBe('Renew passport');
    expect(created.status).toBe(REMINDER_STATUSES.ACTIVE);
    expect(created.priority).toBe('high');
  });

  test('createReminder throws ValidationError for invalid input without scheduling', async () => {
    const insertSpy = jest.spyOn(reminderRepository, 'insertReminder');

    await expect(
      createReminder(fakeDb, { title: '' }, { adapter: mockAdapter })
    ).rejects.toThrow(ValidationError);
    expect(insertSpy).not.toHaveBeenCalled();
    expect(syncSpy).not.toHaveBeenCalled();
  });

  test('updateReminder validates fields and reschedules notification', async () => {
    jest.spyOn(reminderRepository, 'getReminderById').mockResolvedValue({
      id: 'rem-1',
      title: 'Old title',
    });
    const updateSpy = jest
      .spyOn(reminderRepository, 'updateReminderRecord')
      .mockImplementation(async (_db, id, fields) => ({ id, ...fields }));

    const updated = await updateReminder(
      fakeDb,
      'rem-1',
      {
        title: 'New title',
        priority: 'urgent',
        timezoneId: 'UTC',
      },
      { adapter: mockAdapter }
    );

    expect(updateSpy).toHaveBeenCalledTimes(1);
    expect(syncSpy).toHaveBeenCalledWith(fakeDb, updated, mockAdapter);
    expect(updated.title).toBe('New title');
    expect(updated.priority).toBe('urgent');
  });

  test('archiveReminder cancels schedules, unarchiveReminder resyncs, and deleteReminder cancels before soft-delete', async () => {
    jest
      .spyOn(reminderRepository, 'updateReminderStatus')
      .mockImplementation(async (_db, id, status) => ({ id, status }));
    jest.spyOn(reminderRepository, 'softDeleteReminder').mockResolvedValue(true);

    const archived = await archiveReminder(fakeDb, 'rem-1', { adapter: mockAdapter });
    expect(archived.status).toBe(REMINDER_STATUSES.ARCHIVED);
    expect(cancelSpy).toHaveBeenCalledWith(
      fakeDb,
      'rem-1',
      mockAdapter,
      'Reminder archived.'
    );
    expect(cancelSnoozeSpy).toHaveBeenCalledWith(
      fakeDb,
      'rem-1',
      mockAdapter,
      'Reminder archived.'
    );

    const restored = await unarchiveReminder(fakeDb, 'rem-1', { adapter: mockAdapter });
    expect(restored.status).toBe(REMINDER_STATUSES.ACTIVE);
    expect(syncSpy).toHaveBeenCalledWith(fakeDb, restored, mockAdapter);

    await expect(
      deleteReminder(fakeDb, 'rem-1', { adapter: mockAdapter })
    ).resolves.toBe(true);
    expect(cancelSpy).toHaveBeenCalledWith(
      fakeDb,
      'rem-1',
      mockAdapter,
      'Reminder deleted.'
    );
    expect(cancelSnoozeSpy).toHaveBeenCalledWith(
      fakeDb,
      'rem-1',
      mockAdapter,
      'Reminder deleted.'
    );
  });
});
