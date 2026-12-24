export const NOTIFICATION_SOUND_MODES = {
  DEFAULT: 'default',
  SILENT: 'silent',
};

export const NOTIFICATION_SOUND_OPTIONS = [
  { value: NOTIFICATION_SOUND_MODES.DEFAULT, label: 'Default' },
  { value: NOTIFICATION_SOUND_MODES.SILENT, label: 'Silent' },
];

export const ANDROID_CHANNEL_IDS = {
  DEFAULT: 'reminders_default',
  DEFAULT_NO_VIBRATE: 'reminders_default_no_vibrate',
  SILENT: 'reminders_silent',
  SILENT_VIBRATE: 'reminders_silent_vibrate',
};

const VALID_SOUND_MODES = new Set(Object.values(NOTIFICATION_SOUND_MODES));

export function normalizeSoundMode(value) {
  return VALID_SOUND_MODES.has(value) ? value : NOTIFICATION_SOUND_MODES.DEFAULT;
}

/**
 * Resolves the dedicated Android notification channel ID for the user's
 * sound and vibration preferences (Android 8+ locks sound/vibrate per channel).
 */
export function resolveAndroidChannelId({
  soundMode = NOTIFICATION_SOUND_MODES.DEFAULT,
  vibrate = true,
} = {}) {
  const mode = normalizeSoundMode(soundMode);
  const shouldVibrate = Boolean(vibrate);

  if (mode === NOTIFICATION_SOUND_MODES.SILENT) {
    return shouldVibrate
      ? ANDROID_CHANNEL_IDS.SILENT_VIBRATE
      : ANDROID_CHANNEL_IDS.SILENT;
  }

  return shouldVibrate
    ? ANDROID_CHANNEL_IDS.DEFAULT
    : ANDROID_CHANNEL_IDS.DEFAULT_NO_VIBRATE;
}

/**
 * Resolves the `content.sound` value passed to expo-notifications.
 */
export function resolveNotificationSoundValue({
  soundMode = NOTIFICATION_SOUND_MODES.DEFAULT,
} = {}) {
  return normalizeSoundMode(soundMode) === NOTIFICATION_SOUND_MODES.SILENT
    ? false
    : true;
}
