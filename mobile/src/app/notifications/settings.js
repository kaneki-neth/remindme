import { useCallback, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppIcon,
  Badge,
  Card,
  Chip,
  ScreenHeader,
  ToggleRow,
} from '../../components/ui';
import { getDatabase } from '../../database/client';
import {
  NOTIFICATION_PRESENTATION_OPTIONS,
  NOTIFICATION_PRESENTATION_STYLES,
} from '../../domain/notifications/content';
import {
  NOTIFICATION_SOUND_MODES,
  NOTIFICATION_SOUND_OPTIONS,
} from '../../domain/notifications/sound';
import { runReliabilityCheckAndReconcile } from '../../features/notifications/reliability';
import {
  getNotificationPresentationSettings,
  getNotificationShowDetailsPreference,
  getNotificationSoundSettings,
  setNotificationFullScreenAlarmPreference,
  setNotificationShowDetailsPreference,
  setNotificationSoundPreference,
  setNotificationVibratePreference,
} from '../../features/notifications/scheduler';
import { expoNotificationAdapter } from '../../services/notifications/expoNotificationAdapter';
import {
  playSoundPreview,
  stopSoundPreview,
} from '../../services/notifications/soundPreview';
import {
  getDefaultSnoozeMinutesPreference,
  setDefaultSnoozeMinutesPreference,
  useTheme,
} from '../../theme';

const SNOOZE_CHOICES = [5, 10, 15, 30, 60];

export default function NotificationSettingsScreen() {
  const { colors, typography, radii, spacing } = useTheme();
  const [showDetails, setShowDetails] = useState(true);
  const [presentationStyle, setPresentationStyle] = useState(
    NOTIFICATION_PRESENTATION_STYLES.DETAILED
  );
  const [soundMode, setSoundMode] = useState(NOTIFICATION_SOUND_MODES.DEFAULT);
  const [showSoundPicker, setShowSoundPicker] = useState(false);
  const [vibrate, setVibrate] = useState(true);
  const [fullScreenAlarm, setFullScreenAlarm] = useState(false);
  const [defaultSnooze, setDefaultSnooze] = useState(15);
  const [showSnoozePicker, setShowSnoozePicker] = useState(false);
  const [error, setError] = useState(null);

  const loadSettings = useCallback(async () => {
    setError(null);
    try {
      const db = getDatabase();
      const [showDetailsPref, presentationSettings, soundSettings, snoozePref] =
        await Promise.all([
          getNotificationShowDetailsPreference(db),
          getNotificationPresentationSettings(db),
          getNotificationSoundSettings(db),
          getDefaultSnoozeMinutesPreference(db),
        ]);
      setShowDetails(showDetailsPref);
      setPresentationStyle(presentationSettings.presentationStyle);
      setFullScreenAlarm(Boolean(presentationSettings.fullScreenAlarm));
      setSoundMode(soundSettings.soundMode);
      setVibrate(soundSettings.vibrate);
      setDefaultSnooze(snoozePref);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load notification settings.'
      );
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadSettings();
      return () => {
        stopSoundPreview();
      };
    }, [loadSettings])
  );

  const handleToggleShowDetails = async (nextValue) => {
    setShowDetails(nextValue);
    try {
      await setNotificationShowDetailsPreference(getDatabase(), nextValue);
    } catch (err) {
      setShowDetails(!nextValue);
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save privacy preference.'
      );
    }
  };

  const handleChangeSoundMode = async (nextMode) => {
    const prev = soundMode;
    setSoundMode(nextMode);
    setError(null);
    if (
      nextMode !== NOTIFICATION_SOUND_MODES.DEFAULT &&
      nextMode !== NOTIFICATION_SOUND_MODES.SILENT
    ) {
      playSoundPreview(nextMode).catch(() => {});
    } else {
      stopSoundPreview();
    }
    try {
      const db = getDatabase();
      await setNotificationSoundPreference(db, nextMode);
      await expoNotificationAdapter
        .configureForegroundHandler({
          playSound: nextMode !== NOTIFICATION_SOUND_MODES.SILENT,
        })
        .catch(() => {});
      await runReliabilityCheckAndReconcile(db).catch(() => {});
    } catch (err) {
      setSoundMode(prev);
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save notification sound setting.'
      );
    }
  };

  const handleToggleVibrate = async (nextVibrate) => {
    setVibrate(nextVibrate);
    setError(null);
    try {
      const db = getDatabase();
      await setNotificationVibratePreference(db, nextVibrate);
      await runReliabilityCheckAndReconcile(db).catch(() => {});
    } catch (err) {
      setVibrate(!nextVibrate);
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save vibration setting.'
      );
    }
  };

  const handleToggleFullScreenAlarm = async (nextEnabled) => {
    setFullScreenAlarm(nextEnabled);
    setError(null);
    try {
      const db = getDatabase();
      await setNotificationFullScreenAlarmPreference(db, nextEnabled);
      await runReliabilityCheckAndReconcile(db).catch(() => {});
    } catch (err) {
      setFullScreenAlarm(!nextEnabled);
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save full-screen alarm setting.'
      );
    }
  };

  const handleSelectDefaultSnooze = async (minutes) => {
    setDefaultSnooze(minutes);
    setShowSnoozePicker(false);
    try {
      await setDefaultSnoozeMinutesPreference(getDatabase(), minutes);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save default remind-again duration.'
      );
    }
  };

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
      edges={['top', 'bottom']}
    >
      <ScreenHeader
        title="Notifications & privacy"
        leftIcon="arrow_back"
        onLeftPress={() => router.back()}
        bordered
      />

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.md,
          paddingBottom: spacing.section,
          gap: spacing.md,
        }}
      >
        {error ? (
          <Card tone="error" bordered={false}>
            <Text style={[typography.bodySm, { color: colors.onErrorContainer }]}>
              {error}
            </Text>
          </Card>
        ) : null}

        <Card tone="low" style={{ gap: spacing.md }}>
          <Pressable
            onPress={() => setShowSnoozePicker((v) => !v)}
            style={styles.settingRow}
          >
            <View style={{ flex: 1 }}>
              <Text style={typography.labelLg}>Default remind-again delay</Text>
              <Text style={[typography.bodySm, { marginTop: 2 }]}>
                Applied when tapping Remind again
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Badge
                label={defaultSnooze === 60 ? '1 hour' : `${defaultSnooze} min`}
                tone="secondary"
              />
              <View
                style={{
                  transform: [{ rotate: showSnoozePicker ? '90deg' : '0deg' }],
                }}
              >
                <AppIcon
                  name="chevron_right"
                  size={20}
                  color={colors.onSurfaceVariant}
                />
              </View>
            </View>
          </Pressable>

          {showSnoozePicker ? (
            <View style={styles.chipWrap}>
              {SNOOZE_CHOICES.map((mins) => (
                <Chip
                  key={mins}
                  label={mins === 60 ? '1 hour' : `${mins} min`}
                  selected={defaultSnooze === mins}
                  onPress={() => handleSelectDefaultSnooze(mins)}
                />
              ))}
            </View>
          ) : null}

          <View
            style={[styles.divider, { backgroundColor: colors.outlineVariant }]}
          />

          <Pressable
            onPress={() => router.push('/notifications/appearance')}
            style={styles.settingRow}
          >
            <View style={{ flex: 1 }}>
              <Text style={typography.labelLg}>Notification appearance</Text>
              <Text style={[typography.bodySm, { marginTop: 2 }]}>
                Choose Private, Compact, or Detailed alert style & actions
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Badge
                label={
                  NOTIFICATION_PRESENTATION_OPTIONS.find(
                    (o) => o.value === presentationStyle
                  )?.shortLabel ?? 'Detailed'
                }
                tone="secondary"
              />
              <AppIcon
                name="chevron_right"
                size={20}
                color={colors.onSurfaceVariant}
              />
            </View>
          </Pressable>

          <View
            style={[styles.divider, { backgroundColor: colors.outlineVariant }]}
          />

          <ToggleRow
            title="Detailed notification previews"
            subtitle={
              showDetails
                ? 'Shows reminder title and due time on lock screen (Default)'
                : 'Private mode: shows "You have a reminder." only'
            }
            value={showDetails}
            onValueChange={handleToggleShowDetails}
          />
        </Card>

        <Card tone="low" style={{ gap: spacing.md }}>
          <Pressable
            onPress={() => setShowSoundPicker((v) => !v)}
            style={styles.settingRow}
          >
            <View style={{ flex: 1 }}>
              <Text style={typography.labelLg}>Notification sound</Text>
              <Text style={[typography.bodySm, { marginTop: 2 }]}>
                {NOTIFICATION_SOUND_OPTIONS.find((o) => o.value === soundMode)
                  ?.description ?? 'Uses your device default notification tone'}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Badge
                label={
                  NOTIFICATION_SOUND_OPTIONS.find((o) => o.value === soundMode)
                    ?.label ?? 'Default'
                }
                tone="secondary"
              />
              <View
                style={{
                  transform: [{ rotate: showSoundPicker ? '90deg' : '0deg' }],
                }}
              >
                <AppIcon
                  name="chevron_right"
                  size={20}
                  color={colors.onSurfaceVariant}
                />
              </View>
            </View>
          </Pressable>

          {showSoundPicker ? (
            <View style={{ gap: 8 }}>
              {NOTIFICATION_SOUND_OPTIONS.map((opt) => {
                const selected = soundMode === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => handleChangeSoundMode(opt.value)}
                    style={[
                      styles.soundOptionRow,
                      {
                        backgroundColor: selected
                          ? colors.primaryContainer
                          : colors.surfaceContainer,
                        borderColor: selected
                          ? colors.primary
                          : colors.outlineVariant,
                        borderRadius: radii.md,
                      },
                    ]}
                  >
                    <AppIcon
                      name={
                        opt.value === NOTIFICATION_SOUND_MODES.SILENT
                          ? 'volume_off'
                          : opt.isCustom
                            ? 'music_note'
                            : 'volume_up'
                      }
                      size={18}
                      color={
                        selected
                          ? colors.onPrimaryContainer
                          : colors.onSurfaceVariant
                      }
                    />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          typography.labelLg,
                          {
                            color: selected
                              ? colors.onPrimaryContainer
                              : colors.onSurface,
                          },
                        ]}
                      >
                        {opt.label}
                      </Text>
                      <Text
                        style={[
                          typography.bodySm,
                          {
                            color: selected
                              ? colors.onPrimaryContainer
                              : colors.onSurfaceVariant,
                          },
                        ]}
                      >
                        {opt.description}
                      </Text>
                    </View>
                    {opt.isCustom ? (
                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation?.();
                          playSoundPreview(opt.value).catch(() => {});
                        }}
                        hitSlop={8}
                        accessibilityLabel={`Preview ${opt.label}`}
                        style={[
                          styles.previewBtn,
                          {
                            backgroundColor: colors.surfaceContainerLowest,
                            borderColor: colors.outlineVariant,
                            borderRadius: radii.pill,
                          },
                        ]}
                      >
                        <AppIcon
                          name="play_arrow"
                          size={18}
                          color={colors.primary}
                        />
                      </Pressable>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          <View
            style={[styles.divider, { backgroundColor: colors.outlineVariant }]}
          />

          <ToggleRow
            title="Vibration"
            subtitle="Vibrate when reminder alerts fire"
            value={vibrate}
            onValueChange={handleToggleVibrate}
          />

          <View
            style={[styles.divider, { backgroundColor: colors.outlineVariant }]}
          />

          <ToggleRow
            title="Full-screen alarm alerts"
            subtitle="Show a full-screen alarm when a reminder is due"
            value={fullScreenAlarm}
            onValueChange={handleToggleFullScreenAlarm}
          />

          {fullScreenAlarm ? (
            <Text style={typography.bodySm}>
              If it doesn’t appear on your lock screen, allow full-screen
              notifications in System settings.
            </Text>
          ) : null}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  divider: {
    height: 1,
    opacity: 0.5,
  },
  soundOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  previewBtn: {
    width: 32,
    height: 32,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
