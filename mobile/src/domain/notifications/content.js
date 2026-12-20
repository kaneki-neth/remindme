export const DEFAULT_PRIVATE_TITLE = 'RemindMe';
export const DEFAULT_PRIVATE_BODY = 'You have a reminder.';

/**
 * Builds notification content respecting lock-screen privacy.
 * Private mode is the default: sensitive reminder text is hidden unless
 * the user explicitly opts into detailed previews.
 */
export function buildNotificationContent(reminder, { showDetails = false } = {}) {
  const data = {
    reminderId: reminder.id,
  };

  if (!showDetails) {
    return {
      title: DEFAULT_PRIVATE_TITLE,
      body: DEFAULT_PRIVATE_BODY,
      data,
    };
  }

  return {
    title: reminder.title || DEFAULT_PRIVATE_TITLE,
    body: reminder.description ? reminder.description : DEFAULT_PRIVATE_BODY,
    data,
  };
}
