import { formatIsoTimestampsInText } from '../../utils/datetime';

export const NOTIFICATION_HISTORY_FILTERS = {
  ALL: 'all',
  ACTIONS: 'actions',
  SCHEDULED: 'scheduled',
  ERRORS: 'errors',
};

const ACTION_EVENT_TYPES = new Set([
  'acknowledged',
  'snoozed',
  'action_received',
  'scheduling_failed',
]);

const COLLAPSIBLE_EVENT_TYPES = new Set(['scheduled', 'cancelled', 'planned']);

const BURST_WINDOW_MS = 60 * 1000;

/**
 * Formats raw notification event details for human-friendly display:
 * - Converts any raw ISO UTC timestamps (e.g. 2026-12-24T18:00:20.841Z) into local time
 * - Tidies internal scheduler phrasing (e.g. "Reconciled (primary) for ...")
 */
export function formatNotificationEventDetails(details, now = new Date()) {
  if (!details || typeof details !== 'string') {
    return '';
  }

  let cleaned = details.trim();
  cleaned = cleaned.replace(/^Reconciled \(primary\) for /i, 'Scheduled for ');
  cleaned = cleaned.replace(/^Reconciled \(repeat\) for /i, 'Repeat alert scheduled for ');
  cleaned = cleaned.replace(/^Scheduled \(primary\) for /i, 'Scheduled for ');
  cleaned = cleaned.replace(/^Scheduled \(repeat\) for /i, 'Repeat alert scheduled for ');
  cleaned = cleaned.replace(/^Snoozed until /i, 'Remind again at ');

  return formatIsoTimestampsInText(cleaned, now);
}

/**
 * Collapses noisy bursts of identical system events (scheduled / cancelled / planned)
 * for the same reminder occurring within 60 seconds of each other into a single
 * summary entry with a `groupedCount` property.
 *
 * User actions (acknowledged, snoozed, action_received) and errors (scheduling_failed)
 * are never collapsed.
 */
export function collapseNotificationEventBursts(events = []) {
  const result = [];

  for (const event of events) {
    const prev = result[result.length - 1];
    const isCollapsible = COLLAPSIBLE_EVENT_TYPES.has(event.eventType);

    if (
      isCollapsible &&
      prev &&
      prev.eventType === event.eventType &&
      prev.reminderId === event.reminderId
    ) {
      const prevMs = new Date(prev.occurredAtUtc).getTime();
      const currMs = new Date(event.occurredAtUtc).getTime();
      if (
        !Number.isNaN(prevMs) &&
        !Number.isNaN(currMs) &&
        Math.abs(prevMs - currMs) <= BURST_WINDOW_MS
      ) {
        prev.groupedCount = (prev.groupedCount ?? 1) + 1;
        continue;
      }
    }

    result.push({ ...event, groupedCount: 1 });
  }

  return result;
}

/**
 * Filters notification history events by the selected filter tab.
 */
export function filterNotificationEvents(events = [], filter = NOTIFICATION_HISTORY_FILTERS.ALL) {
  switch (filter) {
    case NOTIFICATION_HISTORY_FILTERS.ACTIONS:
      return events.filter((e) => ACTION_EVENT_TYPES.has(e.eventType));
    case NOTIFICATION_HISTORY_FILTERS.SCHEDULED:
      return events.filter(
        (e) => e.eventType === 'scheduled' || e.eventType === 'cancelled' || e.eventType === 'planned'
      );
    case NOTIFICATION_HISTORY_FILTERS.ERRORS:
      return events.filter((e) => e.eventType === 'scheduling_failed');
    case NOTIFICATION_HISTORY_FILTERS.ALL:
    default:
      return events;
  }
}
