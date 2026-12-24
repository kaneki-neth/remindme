export const NOTIFICATION_SOUND_MODES = {
  DEFAULT: 'default',
  SILENT: 'silent',
  WARM_CHIME: 'warm_chime',
  SOFT_BELL: 'soft_bell',
  GENTLE_MARIMBA: 'gentle_marimba',
  CRISP_PULSE: 'crisp_pulse',
};

export const CUSTOM_SOUND_DEFINITIONS = [
  {
    value: NOTIFICATION_SOUND_MODES.WARM_CHIME,
    label: 'Warm Chime',
    description: 'Gentle rising major chord',
    filename: 'warm_chime.wav',
    channelId: 'reminders_sound_warm_chime',
    noVibrateChannelId: 'reminders_sound_warm_chime_nv',
  },
  {
    value: NOTIFICATION_SOUND_MODES.SOFT_BELL,
    label: 'Soft Bell',
    description: 'Resonant two-strike bell',
    filename: 'soft_bell.wav',
    channelId: 'reminders_sound_soft_bell',
    noVibrateChannelId: 'reminders_sound_soft_bell_nv',
  },
  {
    value: NOTIFICATION_SOUND_MODES.GENTLE_MARIMBA,
    label: 'Gentle Marimba',
    description: 'Warm 3-note wooden motif',
    filename: 'gentle_marimba.wav',
    channelId: 'reminders_sound_gentle_marimba',
    noVibrateChannelId: 'reminders_sound_gentle_marimba_nv',
  },
  {
    value: NOTIFICATION_SOUND_MODES.CRISP_PULSE,
    label: 'Crisp Pulse',
    description: 'Clean double-ping alert',
    filename: 'crisp_pulse.wav',
    channelId: 'reminders_sound_crisp_pulse',
    noVibrateChannelId: 'reminders_sound_crisp_pulse_nv',
  },
];

export const NOTIFICATION_SOUND_OPTIONS = [
  {
    value: NOTIFICATION_SOUND_MODES.DEFAULT,
    label: 'Default',
    description: 'Uses your device default notification tone',
    isCustom: false,
  },
  {
    value: NOTIFICATION_SOUND_MODES.SILENT,
    label: 'Silent',
    description: 'Visual banner only (no notification sound)',
    isCustom: false,
  },
  ...CUSTOM_SOUND_DEFINITIONS.map((item) => ({
    value: item.value,
    label: item.label,
    description: item.description,
    isCustom: true,
  })),
];

export const ANDROID_CHANNEL_IDS = {
  DEFAULT: 'reminders_default',
  DEFAULT_NO_VIBRATE: 'reminders_default_no_vibrate',
  SILENT: 'reminders_silent',
  SILENT_VIBRATE: 'reminders_silent_vibrate',
  WARM_CHIME: 'reminders_sound_warm_chime',
  WARM_CHIME_NO_VIBRATE: 'reminders_sound_warm_chime_nv',
  SOFT_BELL: 'reminders_sound_soft_bell',
  SOFT_BELL_NO_VIBRATE: 'reminders_sound_soft_bell_nv',
  GENTLE_MARIMBA: 'reminders_sound_gentle_marimba',
  GENTLE_MARIMBA_NO_VIBRATE: 'reminders_sound_gentle_marimba_nv',
  CRISP_PULSE: 'reminders_sound_crisp_pulse',
  CRISP_PULSE_NO_VIBRATE: 'reminders_sound_crisp_pulse_nv',
};

const CUSTOM_BY_MODE = Object.fromEntries(
  CUSTOM_SOUND_DEFINITIONS.map((item) => [item.value, item])
);

const VALID_SOUND_MODES = new Set(Object.values(NOTIFICATION_SOUND_MODES));

export function normalizeSoundMode(value) {
  return VALID_SOUND_MODES.has(value) ? value : NOTIFICATION_SOUND_MODES.DEFAULT;
}

export function getCustomSoundDefinition(soundMode) {
  return CUSTOM_BY_MODE[normalizeSoundMode(soundMode)] ?? null;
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

  const custom = CUSTOM_BY_MODE[mode];
  if (custom) {
    return shouldVibrate ? custom.channelId : custom.noVibrateChannelId;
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
  const mode = normalizeSoundMode(soundMode);
  if (mode === NOTIFICATION_SOUND_MODES.SILENT) {
    return false;
  }
  const custom = CUSTOM_BY_MODE[mode];
  if (custom) {
    return custom.filename;
  }
  return true;
}
