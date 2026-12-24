import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppIcon, Badge, Button, Chip } from '../../../components/ui';
import { getDatabase } from '../../../database/client';
import {
  NOTIFICATION_SOUND_MODES,
  NOTIFICATION_SOUND_OPTIONS,
} from '../../../domain/notifications/sound';
import { SNOOZE_PRESETS } from '../../../domain/notifications/snooze';
import {
  acknowledgeReminder,
  completeReminder,
  snoozeReminder,
} from '../../../features/notifications/actions';
import { getNotificationSoundSettings } from '../../../features/notifications/scheduler';
import { getRecurrenceRuleForReminder } from '../../../repositories/recurrenceRuleRepository';
import { getReminderById } from '../../../repositories/reminderRepository';
import { dismissAndroidDisplayedNotification } from '../../../services/notifications/androidAlarmAdapter';
import { expoNotificationAdapter } from '../../../services/notifications/expoNotificationAdapter';
import {
  playSoundPreview,
  stopSoundPreview,
} from '../../../services/notifications/soundPreview';
import { getDefaultSnoozeMinutesPreference, useTheme } from '../../../theme';
import { formatTimeOnly } from '../../../utils/datetime';

const QUICK_SNOOZE_OPTIONS = [
  { key: SNOOZE_PRESETS.FIVE_MINUTES, label: '5m' },
  { key: SNOOZE_PRESETS.TEN_MINUTES, label: '10m' },
  { key: SNOOZE_PRESETS.THIRTY_MINUTES, label: '30m' },
  { key: SNOOZE_PRESETS.ONE_HOUR, label: '1h' },
];

export default function ReminderAlarmScreen() {
  const { id, notificationId } = useLocalSearchParams();
  const reminderId = Array.isArray(id) ? id[0] : id;
  const activeNotificationId = Array.isArray(notificationId)
    ? notificationId[0]
    : notificationId;
  const { colors, typography, radii, spacing } = useTheme();

  const [reminder, setReminder] = useState(null);
  const [hasRecurrence, setHasRecurrence] = useState(false);
  const [soundMode, setSoundMode] = useState(NOTIFICATION_SOUND_MODES.DEFAULT);
  const [defaultSnoozeMinutes, setDefaultSnoozeMinutes] = useState(15);
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);

  const stopAlarmAudio = useCallback(() => {
    stopSoundPreview();
    if (activeNotificationId) {
      dismissAndroidDisplayedNotification(activeNotificationId).catch(() => {});
      expoNotificationAdapter.dismissNotification(activeNotificationId).catch(() => {});
    }
  }, [activeNotificationId]);

  const loadAlarm = useCallback(async () => {
    if (!reminderId) {
      setIsLoading(false);
      return;
    }
    try {
      const db = getDatabase();
      const [record, rule, soundSettings, defaultSnooze] = await Promise.all([
        getReminderById(db, reminderId),
        getRecurrenceRuleForReminder(db, reminderId),
        getNotificationSoundSettings(db),
        getDefaultSnoozeMinutesPreference(db),
      ]);
      setReminder(record);
      setHasRecurrence(Boolean(rule));
      setSoundMode(soundSettings.soundMode);
      setDefaultSnoozeMinutes(defaultSnooze);

      // On Android, the OS notification channel / Notifee alarm plays the sound
      // natively without registering a MediaSession in the music player.
      // Only use in-app audio playback on non-Android platforms (e.g. iOS).
      if (
        Platform.OS !== 'android' &&
        soundSettings.soundMode !== NOTIFICATION_SOUND_MODES.SILENT
      ) {
        playSoundPreview(soundSettings.soundMode, { loop: true }).catch(() => {});
      }
    } finally {
      setIsLoading(false);
    }
  }, [reminderId]);

  useEffect(() => {
    loadAlarm();
    return () => {
      stopAlarmAudio();
    };
  }, [loadAlarm, stopAlarmAudio]);

  const finishAndClose = () => {
    stopAlarmAudio();
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  };

  const handleAcknowledge = async () => {
    if (!reminder || isBusy) return;
    setIsBusy(true);
    stopAlarmAudio();
    try {
      await acknowledgeReminder(getDatabase(), reminder.id);
      finishAndClose();
    } finally {
      setIsBusy(false);
    }
  };

  const handleComplete = async () => {
    if (!reminder || isBusy) return;
    setIsBusy(true);
    stopAlarmAudio();
    try {
      await completeReminder(getDatabase(), reminder.id);
      finishAndClose();
    } finally {
      setIsBusy(false);
    }
  };

  const handleSnooze = async (preset) => {
    if (!reminder || isBusy) return;
    setIsBusy(true);
    stopAlarmAudio();
    try {
      await snoozeReminder(getDatabase(), reminder.id, { preset });
      finishAndClose();
    } finally {
      setIsBusy(false);
    }
  };

  const defaultSnoozePreset =
    {
      5: SNOOZE_PRESETS.FIVE_MINUTES,
      10: SNOOZE_PRESETS.TEN_MINUTES,
      15: SNOOZE_PRESETS.FIFTEEN_MINUTES,
      30: SNOOZE_PRESETS.THIRTY_MINUTES,
      60: SNOOZE_PRESETS.ONE_HOUR,
    }[defaultSnoozeMinutes] ?? SNOOZE_PRESETS.FIFTEEN_MINUTES;

  const soundLabel =
    NOTIFICATION_SOUND_OPTIONS.find((o) => o.value === soundMode)?.label ??
    'Warm Chime';

  const displayTime = reminder?.dueAtUtc
    ? formatTimeOnly(reminder.dueAtUtc)
    : formatTimeOnly(new Date().toISOString());

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
      edges={['top', 'bottom']}
    >
      <View style={[styles.topBar, { paddingHorizontal: spacing.lg }]}>
        <Pressable
          onPress={finishAndClose}
          hitSlop={10}
          style={styles.dismissBtn}
          accessibilityRole="button"
        >
          <AppIcon name="close" size={20} color={colors.onSurfaceVariant} />
          <Text style={[typography.labelMd, { color: colors.onSurfaceVariant }]}>
            Dismiss
          </Text>
        </Pressable>

        <Badge
          label={
            reminder?.categoryName
              ? `ALARM · ${reminder.categoryName.toUpperCase()}`
              : 'ACTIVE REMINDER'
          }
          tone="primary"
        />
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : !reminder ? (
        <View style={[styles.center, { padding: spacing.xl, gap: spacing.md }]}>
          <Text style={typography.headlineMd}>Reminder unavailable</Text>
          <Button label="Close" variant="primary" onPress={finishAndClose} />
        </View>
      ) : (
        <View
          style={[
            styles.body,
            { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl },
          ]}
        >
          <View style={styles.hero}>
            <View
              style={[
                styles.bellHalo,
                {
                  backgroundColor: colors.primaryContainer,
                  borderColor: colors.primary,
                  borderRadius: radii.pill,
                },
              ]}
            >
              <AppIcon
                name="notifications_active"
                size={40}
                color={colors.onPrimaryContainer}
              />
            </View>

            <Text
              style={[
                typography.displayLg,
                { fontSize: 42, lineHeight: 48, marginTop: spacing.lg },
              ]}
            >
              {displayTime}
            </Text>

            <Text
              style={[
                typography.headlineLg,
                { textAlign: 'center', marginTop: spacing.sm },
              ]}
              numberOfLines={3}
            >
              {reminder.title}
            </Text>

            {reminder.description ? (
              <Text
                style={[
                  typography.bodyMd,
                  { textAlign: 'center', marginTop: spacing.xs },
                ]}
                numberOfLines={3}
              >
                {reminder.description}
              </Text>
            ) : null}

            <View style={[styles.soundPill, { marginTop: spacing.md }]}>
              <AppIcon
                name={
                  soundMode === NOTIFICATION_SOUND_MODES.SILENT
                    ? 'volume_off'
                    : 'volume_up'
                }
                size={16}
                color={colors.onSurfaceVariant}
              />
              <Text style={typography.bodySm}>
                {soundMode === NOTIFICATION_SOUND_MODES.SILENT
                  ? 'Silent alert'
                  : `${soundLabel} · Looping`}
              </Text>
            </View>
          </View>

          <View style={{ gap: spacing.md }}>
            <View style={styles.primaryPair}>
              <Pressable
                onPress={handleAcknowledge}
                disabled={isBusy}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.actionTile,
                  {
                    backgroundColor: colors.secondaryContainer,
                    borderRadius: radii.lg,
                    opacity: pressed || isBusy ? 0.8 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    typography.titleMd,
                    { color: colors.onSecondaryContainer },
                  ]}
                >
                  Acknowledge
                </Text>
                <Text
                  style={[
                    typography.bodySm,
                    { color: colors.onSecondaryContainer, marginTop: 2 },
                  ]}
                >
                  Mark seen, keep open
                </Text>
              </Pressable>

              <Pressable
                onPress={handleComplete}
                disabled={isBusy}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.actionTile,
                  {
                    backgroundColor: colors.primary,
                    borderRadius: radii.lg,
                    opacity: pressed || isBusy ? 0.8 : 1,
                  },
                ]}
              >
                <Text style={[typography.titleMd, { color: colors.onPrimary }]}>
                  Complete
                </Text>
                <Text
                  style={[
                    typography.bodySm,
                    { color: colors.onPrimary, opacity: 0.9, marginTop: 2 },
                  ]}
                >
                  {hasRecurrence ? 'Finish & advance' : 'Mark finished'}
                </Text>
              </Pressable>
            </View>

            <Button
              label={`Remind in ${defaultSnoozeMinutes === 60 ? '1 hour' : `${defaultSnoozeMinutes} min`}`}
              icon="snooze"
              variant="outlined"
              size="lg"
              fullWidth
              disabled={isBusy}
              onPress={() => handleSnooze(defaultSnoozePreset)}
            />

            <View style={styles.quickSnoozeRow}>
              {QUICK_SNOOZE_OPTIONS.map((opt) => (
                <Chip
                  key={opt.key}
                  label={opt.label}
                  onPress={() => handleSnooze(opt.key)}
                />
              ))}
            </View>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  dismissBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    justifyContent: 'space-between',
  },
  hero: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellHalo: {
    width: 88,
    height: 88,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soundPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  primaryPair: {
    flexDirection: 'row',
    gap: 12,
  },
  actionTile: {
    flex: 1,
    paddingVertical: 16,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickSnoozeRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
});
