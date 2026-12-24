import {
  buildNotificationContent,
  COMPACT_DEFAULT_BODY,
  DEFAULT_PRIVATE_BODY,
  DEFAULT_PRIVATE_TITLE,
  normalizePresentationStyle,
  NOTIFICATION_PRESENTATION_STYLES,
} from '../../src/domain/notifications/content';
import {
  getNotificationPresentationSettings,
  setNotificationPresentationStylePreference,
  setNotificationShowActionsPreference,
} from '../../src/features/notifications/scheduler';

function createMetaDb() {
  const store = new Map();
  return {
    runAsync: jest.fn(async (_sql, params) => {
      const [key, value, updatedAt] = params;
      store.set(key, { key, value, updated_at: updatedAt });
      return { changes: 1 };
    }),
    getFirstAsync: jest.fn(async (_sql, params) => store.get(params[0]) ?? null),
  };
}

describe('buildNotificationContent', () => {
  const reminder = {
    id: 'rem-42',
    title: 'Take blood pressure medication',
    description: '10mg after breakfast',
    categoryName: 'Health',
    dueAtUtc: '2026-12-20T09:00:00.000Z',
  };

  test('hides sensitive reminder details by default (private lock-screen mode)', () => {
    const content = buildNotificationContent(reminder);

    expect(content).toEqual({
      title: DEFAULT_PRIVATE_TITLE,
      body: DEFAULT_PRIVATE_BODY,
      data: { reminderId: 'rem-42' },
    });
  });

  test('shows reminder title and description when showDetails is enabled', () => {
    const content = buildNotificationContent(
      {
        id: 'rem-42',
        title: 'Take blood pressure medication',
        description: '10mg after breakfast',
      },
      { showDetails: true }
    );

    expect(content).toEqual({
      title: 'Take blood pressure medication',
      body: '10mg after breakfast',
      data: { reminderId: 'rem-42' },
    });
  });

  test('falls back to generic body when showDetails is enabled and description is missing', () => {
    const content = buildNotificationContent(
      { id: 'rem-43', title: 'Call mom', description: null },
      { showDetails: true }
    );

    expect(content.title).toBe('Call mom');
    expect(content.body).toBe(DEFAULT_PRIVATE_BODY);
  });

  test('supports compact presentation style (title only, hides notes and time)', () => {
    const content = buildNotificationContent(reminder, {
      presentationStyle: NOTIFICATION_PRESENTATION_STYLES.COMPACT,
    });

    expect(content).toEqual({
      title: 'Take blood pressure medication',
      body: COMPACT_DEFAULT_BODY,
      data: { reminderId: 'rem-42' },
    });
  });

  test('supports detailed presentation style with category subtitle and due time', () => {
    const content = buildNotificationContent(reminder, {
      presentationStyle: NOTIFICATION_PRESENTATION_STYLES.DETAILED,
    });

    expect(content.title).toBe('Take blood pressure medication');
    expect(content.subtitle).toBe('Health');
    expect(content.body).toContain('10mg after breakfast');
    expect(content.body).toContain('Due ');
  });

  test('normalizes invalid presentation styles to private default', () => {
    expect(normalizePresentationStyle('unknown')).toBe(
      NOTIFICATION_PRESENTATION_STYLES.PRIVATE
    );
    expect(normalizePresentationStyle('compact')).toBe(
      NOTIFICATION_PRESENTATION_STYLES.COMPACT
    );
  });

  test('persists presentation style and showActions preferences in app_meta', async () => {
    const db = createMetaDb();
    expect(await getNotificationPresentationSettings(db)).toEqual({
      presentationStyle: NOTIFICATION_PRESENTATION_STYLES.PRIVATE,
      showDetails: false,
      showActions: true,
    });

    await setNotificationPresentationStylePreference(
      db,
      NOTIFICATION_PRESENTATION_STYLES.COMPACT
    );
    await setNotificationShowActionsPreference(db, false);

    expect(await getNotificationPresentationSettings(db)).toEqual({
      presentationStyle: NOTIFICATION_PRESENTATION_STYLES.COMPACT,
      showDetails: true,
      showActions: false,
    });
  });
});
