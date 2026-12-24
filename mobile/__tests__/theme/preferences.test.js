import { listRecentNotificationEvents } from '../../src/repositories/notificationEventRepository';
import {
  getDefaultSnoozeMinutesPreference,
  getThemeModePreference,
  setDefaultSnoozeMinutesPreference,
  setThemeModePreference,
  THEME_MODES,
} from '../../src/theme/ThemeProvider';

function createMetaDb() {
  const store = new Map();
  return {
    runAsync: jest.fn(async (_sql, params) => {
      const [key, value, updatedAt] = params;
      store.set(key, { key, value, updated_at: updatedAt });
      return { changes: 1 };
    }),
    getFirstAsync: jest.fn(async (_sql, params) => store.get(params[0]) ?? null),
    getAllAsync: jest.fn(async () => [
      {
        id: 'evt-1',
        reminder_id: 'rem-1',
        reminder_title: 'Pay electricity bill',
        schedule_id: 'sch-1',
        device_notification_id: 'dev-1',
        event_type: 'scheduled',
        occurred_at_utc: '2026-12-20T09:00:00.000Z',
        details: '1 trigger queued',
      },
    ]),
  };
}

describe('theme, snooze preferences, and notification history', () => {
  test('persists and validates theme mode preference', async () => {
    const db = createMetaDb();
    expect(await getThemeModePreference(db)).toBe(THEME_MODES.SYSTEM);

    await setThemeModePreference(db, THEME_MODES.DARK);
    expect(await getThemeModePreference(db)).toBe(THEME_MODES.DARK);

    await setThemeModePreference(db, 'invalid-mode');
    expect(await getThemeModePreference(db)).toBe(THEME_MODES.SYSTEM);
  });

  test('persists and validates default snooze duration preference', async () => {
    const db = createMetaDb();
    expect(await getDefaultSnoozeMinutesPreference(db)).toBe(15);

    await setDefaultSnoozeMinutesPreference(db, 30);
    expect(await getDefaultSnoozeMinutesPreference(db)).toBe(30);
  });

  test('listRecentNotificationEvents maps joined reminderTitle', async () => {
    const db = createMetaDb();
    const events = await listRecentNotificationEvents(db, { limit: 10 });
    expect(events).toHaveLength(1);
    expect(events[0].reminderTitle).toBe('Pay electricity bill');
    expect(events[0].eventType).toBe('scheduled');
  });
});
