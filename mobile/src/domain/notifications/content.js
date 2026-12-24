import { formatRelativeDueLabel } from '../../utils/datetime';

export const DEFAULT_PRIVATE_TITLE = 'RemindMe';
export const DEFAULT_PRIVATE_BODY = 'You have a reminder.';
export const COMPACT_DEFAULT_BODY = 'Tap to view details.';

export const NOTIFICATION_PRESENTATION_STYLES = {
  PRIVATE: 'private',
  COMPACT: 'compact',
  DETAILED: 'detailed',
};

export const NOTIFICATION_PRESENTATION_OPTIONS = [
  {
    value: NOTIFICATION_PRESENTATION_STYLES.DETAILED,
    label: 'Detailed (Default)',
    shortLabel: 'Detailed',
    description: 'Shows reminder title, category, due time, and notes on the notification banner.',
  },
  {
    value: NOTIFICATION_PRESENTATION_STYLES.COMPACT,
    label: 'Compact',
    shortLabel: 'Compact',
    description: 'Shows the reminder title only, hiding notes, category, and due time.',
  },
  {
    value: NOTIFICATION_PRESENTATION_STYLES.PRIVATE,
    label: 'Private',
    shortLabel: 'Private',
    description: 'Shows "RemindMe · You have a reminder." Hides sensitive details on the lock screen.',
  },
];

const VALID_STYLES = new Set(Object.values(NOTIFICATION_PRESENTATION_STYLES));

export function normalizePresentationStyle(value) {
  return VALID_STYLES.has(value)
    ? value
    : NOTIFICATION_PRESENTATION_STYLES.DETAILED;
}

/**
 * Builds notification content respecting the chosen presentation style.
 * Detailed is the default; users can opt into Compact or Private lock-screen mode.
 */
export function buildNotificationContent(
  reminder,
  { showDetails = true, presentationStyle = null } = {}
) {
  const data = {
    reminderId: reminder.id,
  };

  const effectiveStyle = presentationStyle
    ? normalizePresentationStyle(presentationStyle)
    : showDetails
      ? NOTIFICATION_PRESENTATION_STYLES.DETAILED
      : NOTIFICATION_PRESENTATION_STYLES.PRIVATE;

  if (effectiveStyle === NOTIFICATION_PRESENTATION_STYLES.PRIVATE) {
    return {
      title: DEFAULT_PRIVATE_TITLE,
      body: DEFAULT_PRIVATE_BODY,
      data,
    };
  }

  if (effectiveStyle === NOTIFICATION_PRESENTATION_STYLES.COMPACT) {
    return {
      title: reminder.title || DEFAULT_PRIVATE_TITLE,
      body: COMPACT_DEFAULT_BODY,
      data,
    };
  }

  // Detailed style
  const title = reminder.title || DEFAULT_PRIVATE_TITLE;
  const bodyParts = [];
  if (presentationStyle && reminder.dueAtUtc) {
    bodyParts.push(`Due ${formatRelativeDueLabel(reminder.dueAtUtc)}`);
  }
  if (reminder.description) {
    bodyParts.push(reminder.description);
  }
  const body =
    bodyParts.length > 0 ? bodyParts.join(' · ') : DEFAULT_PRIVATE_BODY;

  const content = { title, body, data };
  if (presentationStyle && reminder.categoryName) {
    content.subtitle = reminder.categoryName;
  }
  return content;
}
