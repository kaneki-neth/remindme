import { useCallback, useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TourTarget } from '../../components/TourTarget';
import {
  AppIcon,
  Badge,
  BrandMark,
  Button,
  Card,
  Chip,
  ScreenHeader,
  SegmentedControl,
  ToggleRow,
} from '../../components/ui';
import {
  useTour,
  useTourScrollView,
} from '../../features/onboarding/TourProvider';
import { getDatabase } from '../../database/client';
import { collectNotificationDiagnostics } from '../../features/notifications/diagnostics';
import { runReliabilityCheckAndReconcile } from '../../features/notifications/reliability';
import {
  NOTIFICATION_PRESENTATION_OPTIONS,
  NOTIFICATION_PRESENTATION_STYLES,
} from '../../domain/notifications/content';
import {
  NOTIFICATION_SOUND_MODES,
  NOTIFICATION_SOUND_OPTIONS,
} from '../../domain/notifications/sound';
import {
  getNotificationFullScreenAlarmPreference,
  getNotificationPresentationSettings,
  getNotificationShowDetailsPreference,
  getNotificationSoundSettings,
  setNotificationFullScreenAlarmPreference,
  setNotificationShowDetailsPreference,
  setNotificationSoundPreference,
  setNotificationVibratePreference,
} from '../../features/notifications/scheduler';
import {
  getLocalProfile,
  getProfileInitials,
} from '../../features/profile/localProfile';
import { expoNotificationAdapter } from '../../services/notifications/expoNotificationAdapter';
import {
  playSoundPreview,
  stopSoundPreview,
} from '../../services/notifications/soundPreview';
import {
  getDefaultSnoozeMinutesPreference,
  setDefaultSnoozeMinutesPreference,
  THEME_MODES,
  useTheme,
} from '../../theme';

const APPEARANCE_OPTIONS = [
  { value: THEME_MODES.LIGHT, label: 'Light' },
  { value: THEME_MODES.DARK, label: 'Dark' },
  { value: THEME_MODES.SYSTEM, label: 'System' },
];

const SNOOZE_CHOICES = [5, 10, 15, 30, 60];

const PERMISSION_LABELS = {
  granted: 'Granted',
  denied: 'Denied',
  undetermined: 'Not requested',
};

export default function SettingsScreen() {
  const { colors, typography, radii, spacing, themeMode, setThemeMode } = useTheme();
  const tour = useTour();
  const tourScroll = useTourScrollView('settings-scroll');
  const [profile, setProfile] = useState(null);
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
  const [permission, setPermission] = useState({
    status: 'undetermined',
    granted: false,
    canAskAgain: true,
  });
  const [diagnostics, setDiagnostics] = useState(null);
  const [isReconciling, setIsReconciling] = useState(false);
  const [error, setError] = useState(null);

  const loadSettings = useCallback(async () => {
    setError(null);
    try {
      const db = getDatabase();
      const [
        showDetailsPref,
        presentationSettings,
        soundSettings,
        snoozePref,
        diag,
        localProfile,
      ] = await Promise.all([
        getNotificationShowDetailsPreference(db),
        getNotificationPresentationSettings(db),
        getNotificationSoundSettings(db),
        getDefaultSnoozeMinutesPreference(db),
        collectNotificationDiagnostics(db),
        getLocalProfile(db),
      ]);
      setProfile(localProfile);
      setShowDetails(showDetailsPref);
      setPresentationStyle(presentationSettings.presentationStyle);
      setFullScreenAlarm(Boolean(presentationSettings.fullScreenAlarm));
      setSoundMode(soundSettings.soundMode);
      setVibrate(soundSettings.vibrate);
      setDefaultSnooze(snoozePref);
      setDiagnostics(diag);
      setPermission(diag.permission);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load settings.');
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
          : 'Unable to save default snooze duration.'
      );
    }
  };

  const handleRequestPermission = async () => {
    setError(null);
    try {
      const nextStatus = await expoNotificationAdapter.requestPermission();
      setPermission(nextStatus);
      if (nextStatus.granted) {
        await runReliabilityCheckAndReconcile(getDatabase());
      }
      const nextDiag = await collectNotificationDiagnostics(getDatabase());
      setDiagnostics(nextDiag);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to request notification permission.'
      );
    }
  };

  const handleReconcileNow = async () => {
    setError(null);
    setIsReconciling(true);
    try {
      const db = getDatabase();
      await runReliabilityCheckAndReconcile(db);
      const nextDiag = await collectNotificationDiagnostics(db);
      setDiagnostics(nextDiag);
      setPermission(nextDiag.permission);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to reconcile notifications.'
      );
    } finally {
      setIsReconciling(false);
    }
  };

  const handleOpenSystemSettings = async () => {
    try {
      await Linking.openSettings();
    } catch {
      setError('Unable to open system settings on this device.');
    }
  };

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <ScreenHeader title="Settings" />

      <ScrollView
        {...tourScroll}
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.xs,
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

        <Card
          tone="low"
          onPress={() => router.push('/profile')}
          style={styles.navRowCard}
        >
          <View
            style={{
              width: 42,
              height: 42,
              borderRadius: radii.pill,
              backgroundColor: colors.primaryContainer,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {getProfileInitials(profile?.displayName) ? (
              <Text
                style={[
                  typography.labelLg,
                  { color: colors.onPrimaryContainer },
                ]}
              >
                {getProfileInitials(profile?.displayName)}
              </Text>
            ) : (
              <AppIcon
                name="person"
                size={20}
                color={colors.onPrimaryContainer}
              />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={typography.titleMd}>
              {profile?.displayName || 'Set up your profile'}
            </Text>
            <Text style={[typography.bodySm, { marginTop: 2 }]} numberOfLines={1}>
              {profile?.email || 'Personalize your dashboard greeting'}
            </Text>
          </View>
          <AppIcon
            name="chevron_right"
            size={20}
            color={colors.onSurfaceVariant}
          />
        </Card>

        <Card tone="low" style={{ gap: spacing.md }}>
          <Text style={typography.titleMd}>Appearance</Text>
          <SegmentedControl
            options={APPEARANCE_OPTIONS}
            value={themeMode}
            onChange={setThemeMode}
          />
        </Card>

        <Card tone="low" style={{ gap: spacing.md }}>
          <Text style={typography.titleMd}>Notifications & privacy</Text>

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
            <Badge
              label={defaultSnooze === 60 ? '1 hour' : `${defaultSnooze} min`}
              tone="secondary"
            />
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

          <View
            style={[styles.divider, { backgroundColor: colors.outlineVariant }]}
          />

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
            <Badge
              label={
                NOTIFICATION_SOUND_OPTIONS.find((o) => o.value === soundMode)
                  ?.label ?? 'Default'
              }
              tone="secondary"
            />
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

          <ToggleRow
            title="Vibration"
            subtitle="Vibrate on Android alerts (iOS follows system haptics)"
            value={vibrate}
            onValueChange={handleToggleVibrate}
          />

          <View
            style={[styles.divider, { backgroundColor: colors.outlineVariant }]}
          />

          <ToggleRow
            title="Full-screen alarm alerts"
            subtitle="Android: wake lock screen with full-screen alarm (EAS build). iOS: banner alert opening alarm screen on tap."
            value={fullScreenAlarm}
            onValueChange={handleToggleFullScreenAlarm}
          />

          {fullScreenAlarm ? (
            <Text style={typography.bodySm}>
              Android 14+ requires “Full-screen notifications” permission in
              System settings. iOS always shows a lock-screen banner first.
            </Text>
          ) : null}

          <Text style={typography.bodySm}>
            Built-in custom tones require an EAS build (not Expo Go). To use a
            custom ringtone or song on Android, pick it inside System settings →
            Notifications → Reminders.
          </Text>
        </Card>

        <Card
          tone="low"
          onPress={() => router.push('/categories')}
          style={styles.navRowCard}
        >
          <AppIcon name="label" size={20} color={colors.primary} />
          <Text style={[typography.titleMd, { flex: 1 }]}>
            Manage categories
          </Text>
          <AppIcon
            name="chevron_right"
            size={20}
            color={colors.onSurfaceVariant}
          />
        </Card>

        <Card
          tone="low"
          onPress={() => router.push('/notifications/history')}
          style={styles.navRowCard}
        >
          <AppIcon name="history" size={20} color={colors.primary} />
          <Text style={[typography.titleMd, { flex: 1 }]}>
            Notification history
          </Text>
          <AppIcon
            name="chevron_right"
            size={20}
            color={colors.onSurfaceVariant}
          />
        </Card>

        <Card tone="low" style={{ gap: spacing.md }}>
          <View style={styles.settingRow}>
            <Text style={typography.titleMd}>Notification health</Text>
            <Badge
              label={PERMISSION_LABELS[permission.status] ?? permission.status}
              tone={permission.granted ? 'success' : 'error'}
            />
          </View>

          {diagnostics ? (
            <Text style={typography.bodySm}>
              Pending OS notifications: {diagnostics.osPendingCount ?? 0} ·
              Tracked active schedules: {diagnostics.trackedPendingCount ?? 0}
              {diagnostics.failedSchedulesCount > 0
                ? ` · ${diagnostics.failedSchedulesCount} failed`
                : ''}
            </Text>
          ) : null}

          <View style={styles.healthBtnRow}>
            {!permission.granted ? (
              <Button
                label="Allow notifications"
                variant="primary"
                size="sm"
                onPress={handleRequestPermission}
                style={{ flex: 1 }}
              />
            ) : (
              <Button
                label={isReconciling ? 'Reconciling…' : 'Reconcile now'}
                icon="sync"
                variant="secondary"
                size="sm"
                disabled={isReconciling}
                onPress={handleReconcileNow}
                style={{ flex: 1 }}
              />
            )}
            <Button
              label="System settings"
              variant="outlined"
              size="sm"
              onPress={handleOpenSystemSettings}
              style={{ flex: 1 }}
            />
          </View>
        </Card>

        <Card tone="low" style={{ gap: spacing.md }}>
          <View style={styles.settingRow}>
            <Text style={typography.titleMd}>Account & sync</Text>
            <Badge label="Optional" tone="secondary" />
          </View>
          <Text style={typography.bodySm}>
            RemindMe works 100% offline on this device. No account is required.
          </Text>
          <View
            style={[styles.divider, { backgroundColor: colors.outlineVariant }]}
          />
          <View style={styles.settingRow}>
            <View style={{ flex: 1 }}>
              <Text style={typography.labelLg}>Cloud synchronization</Text>
              <Text style={[typography.bodySm, { marginTop: 2 }]}>
                Planned future feature
              </Text>
            </View>
            <Badge label="Coming soon" tone="neutral" />
          </View>
        </Card>

        <TourTarget id="settings-walkthrough-row">
          <Card
            tone="low"
            onPress={() =>
              tour?.startTour({
                mode: 'replay',
                startRoute: '/(tabs)/settings',
              })
            }
            style={styles.navRowCard}
          >
            <AppIcon name="info" size={20} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={typography.titleMd}>App walkthrough</Text>
              <Text style={[typography.bodySm, { marginTop: 2 }]}>
                Replay the interactive guide to RemindMe
              </Text>
            </View>
            <AppIcon
              name="chevron_right"
              size={20}
              color={colors.onSurfaceVariant}
            />
          </Card>
        </TourTarget>

        <Card tone="low" style={styles.navRowCard}>
          <BrandMark size={40} />
          <View style={{ flex: 1 }}>
            <Text style={typography.titleMd}>About RemindMe</Text>
            <Text style={[typography.monoSm, { marginTop: 2 }]}>
              Version 1.0.0 · Local-first storage
            </Text>
          </View>
          <AppIcon name="info" size={22} color={colors.onSurfaceVariant} />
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
  navRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  healthBtnRow: {
    flexDirection: 'row',
    gap: 10,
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
