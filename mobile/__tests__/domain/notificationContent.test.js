import {
  buildNotificationContent,
  COMPACT_DEFAULT_BODY,
  DEFAULT_PRIVATE_BODY,
  DEFAULT_PRIVATE_TITLE,
  normalizePresentationStyle,
  NOTIFICATION_PRESENTATION_STYLES,
} from '../../src/domain/notifications/content';
import {
  getNotificationFullScreenAlarmPreference,
  getNotificationPresentationSettings,
  setNotificationFullScreenAlarmPreference,
  setNotificationPresentationStylePreference,
  setNotificationShowActionsPreference,
} from '../../src/features/notifications/scheduler';
import {
  isNotifeeNotificationId,
  NOTIFEE_ID_PREFIX,
  stripNotifeePrefix,
} from '../../src/services/notifications/androidAlarmAdapter';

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

  test('shows detailed reminder content by default', () => {
    const content = buildNotificationContent(reminder);

    expect(content).toEqual({
      title: 'Take blood pressure medication',
      body: '10mg after breakfast',
      data: { reminderId: 'rem-42' },
    });
  });

  test('hides sensitive reminder details when private mode is selected', () => {
    const content = buildNotificationContent(reminder, {
      presentationStyle: NOTIFICATION_PRESENTATION_STYLES.PRIVATE,
    });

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

  test('normalizes invalid presentation styles to detailed default', () => {
    expect(normalizePresentationStyle('unknown')).toBe(
      NOTIFICATION_PRESENTATION_STYLES.DETAILED
    );
    expect(normalizePresentationStyle('compact')).toBe(
      NOTIFICATION_PRESENTATION_STYLES.COMPACT
    );
  });

  test('persists presentation style and showActions preferences in app_meta', async () => {
    const db = createMetaDb();
    expect(await getNotificationPresentationSettings(db)).toEqual({
      presentationStyle: NOTIFICATION_PRESENTATION_STYLES.DETAILED,
      showDetails: true,
      showActions: true,
      fullScreenAlarm: false,
    });

    await setNotificationPresentationStylePreference(
      db,
      NOTIFICATION_PRESENTATION_STYLES.COMPACT
    );
    await setNotificationShowActionsPreference(db, false);
    await setNotificationFullScreenAlarmPreference(db, true);

    expect(await getNotificationFullScreenAlarmPreference(db)).toBe(true);
    expect(await getNotificationPresentationSettings(db)).toEqual({
      presentationStyle: NOTIFICATION_PRESENTATION_STYLES.COMPACT,
      showDetails: true,
      showActions: false,
      fullScreenAlarm: true,
    });
  });

  test('formats advance-notice content in detailed mode and hides it in private mode', () => {
    const subReminder = {
      id: 'rem-sub',
      title: 'Netflix',
      reminderType: 'subscription',
      advanceNoticeMinutes: 4320,
      typeMetadata: {
        provider: 'Netflix',
        amount: 549,
        currency: 'PHP',
        billingCycle: 'monthly',
        autoRenew: true,
      },
      dueAtUtc: '2026-12-25T08:00:00.000Z',
    };

    const detailed = buildNotificationContent(subReminder, {
      presentationStyle: NOTIFICATION_PRESENTATION_STYLES.DETAILED,
      kind: 'advance',
      currencyCode: 'PHP',
    });
    expect(detailed.title).toBe('Netflix');
    expect(detailed.body).toContain('Due in 3 days');
    expect(detailed.body).toContain('₱549/mo');

    const privateMode = buildNotificationContent(subReminder, {
      presentationStyle: NOTIFICATION_PRESENTATION_STYLES.PRIVATE,
      kind: 'advance',
      currencyCode: 'PHP',
    });
    expect(privateMode.title).toBe(DEFAULT_PRIVATE_TITLE);
    expect(privateMode.body).toBe(DEFAULT_PRIVATE_BODY);
  });

  test('identifies and strips Notifee prefixed notification IDs', () => {
    const prefixed = `${NOTIFEE_ID_PREFIX}alarm-123`;
    expect(isNotifeeNotificationId(prefixed)).toBe(true);
    expect(stripNotifeePrefix(prefixed)).toBe('alarm-123');
    expect(isNotifeeNotificationId('expo-id-1')).toBe(false);
    expect(stripNotifeePrefix('expo-id-1')).toBe('expo-id-1');
  });
});
