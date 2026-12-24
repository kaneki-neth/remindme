import {
  ANDROID_CHANNEL_IDS,
  CUSTOM_SOUND_DEFINITIONS,
  getCustomSoundDefinition,
  normalizeSoundMode,
  NOTIFICATION_SOUND_MODES,
  resolveAndroidChannelId,
  resolveNotificationSoundValue,
} from '../../src/domain/notifications/sound';
import {
  getNotificationSoundPreference,
  getNotificationSoundSettings,
  getNotificationVibratePreference,
  setNotificationSoundPreference,
  setNotificationVibratePreference,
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

describe('notification sound domain & preferences', () => {
  test('normalizes sound mode with default fallback', () => {
    expect(normalizeSoundMode('default')).toBe(NOTIFICATION_SOUND_MODES.DEFAULT);
    expect(normalizeSoundMode('silent')).toBe(NOTIFICATION_SOUND_MODES.SILENT);
    expect(normalizeSoundMode('warm_chime')).toBe(
      NOTIFICATION_SOUND_MODES.WARM_CHIME
    );
    expect(normalizeSoundMode('unknown')).toBe(NOTIFICATION_SOUND_MODES.DEFAULT);
    expect(normalizeSoundMode(null)).toBe(NOTIFICATION_SOUND_MODES.DEFAULT);
  });

  test('resolves dedicated Android channel IDs for default, silent, and custom sounds', () => {
    expect(
      resolveAndroidChannelId({ soundMode: 'default', vibrate: true })
    ).toBe(ANDROID_CHANNEL_IDS.DEFAULT);
    expect(
      resolveAndroidChannelId({ soundMode: 'default', vibrate: false })
    ).toBe(ANDROID_CHANNEL_IDS.DEFAULT_NO_VIBRATE);
    expect(
      resolveAndroidChannelId({ soundMode: 'silent', vibrate: true })
    ).toBe(ANDROID_CHANNEL_IDS.SILENT_VIBRATE);
    expect(
      resolveAndroidChannelId({ soundMode: 'silent', vibrate: false })
    ).toBe(ANDROID_CHANNEL_IDS.SILENT);
    expect(
      resolveAndroidChannelId({ soundMode: 'warm_chime', vibrate: true })
    ).toBe(ANDROID_CHANNEL_IDS.WARM_CHIME);
    expect(
      resolveAndroidChannelId({ soundMode: 'warm_chime', vibrate: false })
    ).toBe(ANDROID_CHANNEL_IDS.WARM_CHIME_NO_VIBRATE);
    expect(
      resolveAndroidChannelId({ soundMode: 'crisp_pulse', vibrate: true })
    ).toBe(ANDROID_CHANNEL_IDS.CRISP_PULSE);
  });

  test('resolves expo-notifications content.sound value for all modes', () => {
    expect(resolveNotificationSoundValue({ soundMode: 'default' })).toBe(true);
    expect(resolveNotificationSoundValue({ soundMode: 'silent' })).toBe(false);
    expect(resolveNotificationSoundValue({ soundMode: 'warm_chime' })).toBe(
      'warm_chime.wav'
    );
    expect(resolveNotificationSoundValue({ soundMode: 'soft_bell' })).toBe(
      'soft_bell.wav'
    );
    expect(getCustomSoundDefinition('gentle_marimba')?.filename).toBe(
      'gentle_marimba.wav'
    );
    expect(CUSTOM_SOUND_DEFINITIONS).toHaveLength(4);
  });

  test('persists custom sound mode and vibration preferences in app_meta', async () => {
    const db = createMetaDb();

    expect(await getNotificationSoundPreference(db)).toBe(
      NOTIFICATION_SOUND_MODES.DEFAULT
    );
    expect(await getNotificationVibratePreference(db)).toBe(true);

    await setNotificationSoundPreference(db, NOTIFICATION_SOUND_MODES.SOFT_BELL);
    await setNotificationVibratePreference(db, false);

    const settings = await getNotificationSoundSettings(db);
    expect(settings).toEqual({
      soundMode: NOTIFICATION_SOUND_MODES.SOFT_BELL,
      vibrate: false,
    });
  });
});
