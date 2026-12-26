import { useCallback, useState } from 'react';
import {
  Linking,
  Modal,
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
  ScreenHeader,
  SegmentedControl,
} from '../../components/ui';
import {
  useTour,
  useTourScrollView,
} from '../../features/onboarding/TourProvider';
import { getDatabase } from '../../database/client';
import {
  CURRENCY_OPTIONS,
  DEFAULT_CURRENCY_CODE,
  getCurrencyInfo,
} from '../../domain/currency';
import { collectNotificationDiagnostics } from '../../features/notifications/diagnostics';
import { runReliabilityCheckAndReconcile } from '../../features/notifications/reliability';
import {
  getLocalProfile,
  getProfileInitials,
} from '../../features/profile/localProfile';
import {
  getGlobalCurrencyPreference,
  setGlobalCurrencyPreference,
} from '../../features/settings/currency';
import { expoNotificationAdapter } from '../../services/notifications/expoNotificationAdapter';
import { THEME_MODES, useTheme } from '../../theme';

const APPEARANCE_OPTIONS = [
  { value: THEME_MODES.LIGHT, label: 'Light' },
  { value: THEME_MODES.DARK, label: 'Dark' },
  { value: THEME_MODES.SYSTEM, label: 'System' },
];

const PERMISSION_LABELS = {
  granted: 'Allowed',
  denied: 'Blocked',
  undetermined: 'Not set',
};

export default function SettingsScreen() {
  const { colors, typography, radii, spacing, themeMode, setThemeMode } = useTheme();
  const tour = useTour();
  const tourScroll = useTourScrollView('settings-scroll');
  const [profile, setProfile] = useState(null);
  const [permission, setPermission] = useState({
    status: 'undetermined',
    granted: false,
    canAskAgain: true,
  });
  const [diagnostics, setDiagnostics] = useState(null);
  const [currencyCode, setCurrencyCode] = useState(DEFAULT_CURRENCY_CODE);
  const [showCurrencyModal, setShowCurrencyModal] = useState(false);
  const [isReconciling, setIsReconciling] = useState(false);
  const [error, setError] = useState(null);

  const loadSettings = useCallback(async () => {
    setError(null);
    try {
      const db = getDatabase();
      const [diag, localProfile, savedCurrency] = await Promise.all([
        collectNotificationDiagnostics(db),
        getLocalProfile(db),
        getGlobalCurrencyPreference(db),
      ]);
      setProfile(localProfile);
      setDiagnostics(diag);
      setPermission(diag.permission);
      setCurrencyCode(savedCurrency);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load settings.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadSettings();
    }, [loadSettings])
  );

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
        err instanceof Error ? err.message : 'Unable to refresh alerts.'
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

  const handleSelectCurrency = async (nextCode) => {
    setError(null);
    try {
      const saved = await setGlobalCurrencyPreference(getDatabase(), nextCode);
      setCurrencyCode(saved);
      setShowCurrencyModal(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save currency.'
      );
    }
  };

  const activeCurrency = getCurrencyInfo(currencyCode);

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

        <Card
          tone="low"
          onPress={() => router.push('/notifications/settings')}
          style={styles.navRowCard}
        >
          <AppIcon name="notifications_active" size={20} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={typography.titleMd}>Notifications & privacy</Text>
            <Text style={[typography.bodySm, { marginTop: 2 }]}>
              Sounds, previews, remind-again delay & alarm alerts
            </Text>
          </View>
          <AppIcon
            name="chevron_right"
            size={20}
            color={colors.onSurfaceVariant}
          />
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
          onPress={() => setShowCurrencyModal(true)}
          style={styles.navRowCard}
        >
          <AppIcon name="payments" size={20} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={typography.titleMd}>Currency</Text>
            <Text style={[typography.bodySm, { marginTop: 2 }]}>
              {activeCurrency.symbol} {activeCurrency.code} · {activeCurrency.name}
            </Text>
          </View>
          <AppIcon
            name="chevron_right"
            size={20}
            color={colors.onSurfaceVariant}
          />
        </Card>

        <Card tone="low" style={{ gap: spacing.md }}>
          <View style={styles.settingRow}>
            <Text style={typography.titleMd}>Notification status</Text>
            <Badge
              label={PERMISSION_LABELS[permission.status] ?? permission.status}
              tone={permission.granted ? 'success' : 'error'}
            />
          </View>

          {!permission.granted ? (
            <Text style={typography.bodySm}>
              Turn on notifications so RemindMe can alert you on time.
            </Text>
          ) : diagnostics ? (
            <Text style={typography.bodySm}>
              {diagnostics.failedSchedulesCount > 0 ||
              (diagnostics.trackedPendingCount ?? 0) >
                (diagnostics.osPendingCount ?? 0)
                ? 'Some alerts need attention · Tap Refresh alerts.'
                : `All alerts ready · ${diagnostics.osPendingCount ?? 0} upcoming`}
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
                label={isReconciling ? 'Refreshing…' : 'Refresh alerts'}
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
            <Badge label="Coming soon" tone="neutral" />
          </View>
          <Text style={typography.bodySm}>
            Your reminders are saved right on this device. No account is required.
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

      <Modal
        visible={showCurrencyModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCurrencyModal(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setShowCurrencyModal(false)}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[
              styles.modalSheet,
              {
                backgroundColor: colors.surface,
                borderColor: colors.outlineVariant,
                borderRadius: radii.xl,
                padding: spacing.lg,
              },
            ]}
          >
            <View style={styles.settingRow}>
              <Text style={typography.titleMd}>Default currency</Text>
              <Pressable
                onPress={() => setShowCurrencyModal(false)}
                hitSlop={10}
                accessibilityLabel="Close currency picker"
              >
                <AppIcon name="close" size={20} color={colors.onSurfaceVariant} />
              </Pressable>
            </View>
            <Text style={[typography.bodySm, { marginTop: 4, marginBottom: spacing.md }]}>
              Used across bills, subscriptions, and payment summaries.
            </Text>
            <ScrollView style={{ maxHeight: 340 }}>
              <View style={{ gap: spacing.xs }}>
                {CURRENCY_OPTIONS.map((item) => {
                  const selected = item.code === currencyCode;
                  return (
                    <Pressable
                      key={item.code}
                      onPress={() => handleSelectCurrency(item.code)}
                      style={[
                        styles.currencyRow,
                        {
                          borderRadius: radii.md,
                          borderColor: selected ? colors.primary : colors.outlineVariant,
                          backgroundColor: selected
                            ? colors.primaryContainer
                            : colors.surfaceContainerLow,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          typography.titleMd,
                          {
                            width: 34,
                            color: selected
                              ? colors.onPrimaryContainer
                              : colors.primary,
                          },
                        ]}
                      >
                        {item.symbol}
                      </Text>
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
                          {item.code}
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
                          {item.name}
                        </Text>
                      </View>
                      {selected ? (
                        <AppIcon
                          name="check_circle"
                          size={20}
                          color={colors.onPrimaryContainer}
                        />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalSheet: {
    borderWidth: 1,
  },
  currencyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    gap: 10,
  },
});
