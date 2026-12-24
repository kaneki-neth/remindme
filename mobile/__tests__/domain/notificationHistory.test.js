import {
  collapseNotificationEventBursts,
  filterNotificationEvents,
  formatNotificationEventDetails,
  NOTIFICATION_HISTORY_FILTERS,
} from '../../src/domain/notifications/history';
import {
  formatEventTimestamp,
  formatIsoTimestampsInText,
} from '../../src/utils/datetime';

describe('notification history formatting and grouping', () => {
  const now = new Date('2026-12-24T18:30:00.000Z');

  test('replaces raw ISO UTC timestamps in details with readable local time', () => {
    const raw = 'Scheduled (primary) for 2026-12-24T18:00:20.841Z';
    const formatted = formatNotificationEventDetails(raw, now);

    expect(formatted).not.toContain('2026-12-24T18:00:20.841Z');
    expect(formatted).toMatch(/^Scheduled for /);

    const snoozed = formatNotificationEventDetails(
      'Snoozed until 2026-12-24T18:45:00.000Z',
      now
    );
    expect(snoozed).not.toContain('T18:45:00.000Z');
    expect(snoozed).toMatch(/^Remind again at /);

    const repeat = formatNotificationEventDetails(
      'Reconciled (repeat) for 2026-12-24T19:00:00.000Z',
      now
    );
    expect(repeat).not.toContain('T19:00:00.000Z');
    expect(repeat).toMatch(/^Repeat alert scheduled for /);
  });

  test('formatIsoTimestampsInText leaves plain text untouched', () => {
    expect(formatIsoTimestampsInText('Reminder marked completed.', now)).toBe(
      'Reminder marked completed.'
    );
    expect(formatIsoTimestampsInText(null, now)).toBe('');
  });

  test('formatEventTimestamp formats same-day and earlier timestamps cleanly', () => {
    const sameDay = formatEventTimestamp('2026-12-24T18:00:20.841Z', now);
    expect(sameDay).toBeTruthy();
    expect(sameDay).not.toContain('T18:00:20');

    const earlier = formatEventTimestamp('2026-12-20T12:00:00.000Z', now);
    expect(earlier).toBeTruthy();
    expect(earlier).toContain('Dec');
  });

  test('collapses consecutive bursts of scheduled/cancelled events for the same reminder', () => {
    const events = [
      {
        id: '1',
        reminderId: 'rem-1',
        eventType: 'scheduled',
        occurredAtUtc: '2026-12-24T18:00:05.000Z',
      },
      {
        id: '2',
        reminderId: 'rem-1',
        eventType: 'scheduled',
        occurredAtUtc: '2026-12-24T18:00:04.000Z',
      },
      {
        id: '3',
        reminderId: 'rem-1',
        eventType: 'scheduled',
        occurredAtUtc: '2026-12-24T18:00:03.000Z',
      },
      {
        id: '4',
        reminderId: 'rem-1',
        eventType: 'snoozed',
        occurredAtUtc: '2026-12-24T18:00:02.000Z',
      },
      {
        id: '5',
        reminderId: 'rem-1',
        eventType: 'snoozed',
        occurredAtUtc: '2026-12-24T18:00:01.000Z',
      },
    ];

    const collapsed = collapseNotificationEventBursts(events);
    expect(collapsed).toHaveLength(3);
    expect(collapsed[0].groupedCount).toBe(3);
    // User actions like snoozed are never collapsed
    expect(collapsed[1].groupedCount).toBe(1);
    expect(collapsed[2].groupedCount).toBe(1);
  });

  test('filters events by category', () => {
    const events = [
      { id: '1', eventType: 'snoozed' },
      { id: '2', eventType: 'acknowledged' },
      { id: '3', eventType: 'scheduled' },
      { id: '4', eventType: 'cancelled' },
      { id: '5', eventType: 'scheduling_failed' },
    ];

    expect(
      filterNotificationEvents(events, NOTIFICATION_HISTORY_FILTERS.ALL)
    ).toHaveLength(5);
    expect(
      filterNotificationEvents(events, NOTIFICATION_HISTORY_FILTERS.ACTIONS).map(
        (e) => e.id
      )
    ).toEqual(['1', '2', '5']);
    expect(
      filterNotificationEvents(
        events,
        NOTIFICATION_HISTORY_FILTERS.SCHEDULED
      ).map((e) => e.id)
    ).toEqual(['3', '4']);
    expect(
      filterNotificationEvents(events, NOTIFICATION_HISTORY_FILTERS.ERRORS).map(
        (e) => e.id
      )
    ).toEqual(['5']);
  });
});
