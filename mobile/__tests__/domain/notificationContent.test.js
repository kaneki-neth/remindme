import {
  buildNotificationContent,
  DEFAULT_PRIVATE_BODY,
  DEFAULT_PRIVATE_TITLE,
} from '../../src/domain/notifications/content';

describe('buildNotificationContent', () => {
  const reminder = {
    id: 'rem-42',
    title: 'Take blood pressure medication',
    description: '10mg after breakfast',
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
    const content = buildNotificationContent(reminder, { showDetails: true });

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
});
