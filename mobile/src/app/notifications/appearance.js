import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
  Button,
  Card,
  ScreenHeader,
  ToggleRow,
} from '../../components/ui';
import { getDatabase } from '../../database/client';
import {
  buildNotificationContent,
  NOTIFICATION_PRESENTATION_OPTIONS,
  NOTIFICATION_PRESENTATION_STYLES,
} from '../../domain/notifications/content';
import { runReliabilityCheckAndReconcile } from '../../features/notifications/reliability';
import {
  getNotificationPresentationSettings,
  getNotificationSoundSettings,
  setNotificationPresentationStylePreference,
  setNotificationShowActionsPreference,
} from '../../features/notifications/scheduler';
import { expoNotificationAdapter } from '../../services/notifications/expoNotificationAdapter';
import { useTheme } from '../../theme';

function createSampleReminder() {
  const due = new Date();
  due.setHours(17, 0, 0, 0);
  return {
    id: 'preview-sample',
    title: 'Pay electricity bill',
    description: 'Monthly utility statement before 6 PM.',
    categoryName: 'Finance',
    dueAtUtc: due.toISOString(),
  };
}

export default function NotificationAppearanceScreen() {
  const { colors, typography, radii, spacing } = useTheme();
  const [styleMode, setStyleMode] = useState(
    NOTIFICATION_PRESENTATION_STYLES.DETAILED
  );
  const [showActions, setShowActions] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [notice, setNotice] = useState(null);
  const [error, setError] = useState(null);

  const loadSettings = useCallback(async () => {
    setError(null);
    setIsLoading(true);
    try {
      const settings = await getNotificationPresentationSettings(getDatabase());
      setStyleMode(settings.presentationStyle);
      setShowActions(settings.showActions);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load notification appearance.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadSettings();
    }, [loadSettings])
  );

  const sampleReminder = useMemo(() => createSampleReminder(), []);
  const previewContent = useMemo(
    () =>
      buildNotificationContent(sampleReminder, {
        presentationStyle: styleMode,
      }),
    [sampleReminder, styleMode]
  );

  const handleSelectStyle = async (nextStyle) => {
    const prev = styleMode;
    setStyleMode(nextStyle);
    setNotice(null);
    setError(null);
    try {
      const db = getDatabase();
      await setNotificationPresentationStylePreference(db, nextStyle);
      await runReliabilityCheckAndReconcile(db).catch(() => {});
    } catch (err) {
      setStyleMode(prev);
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save presentation style.'
      );
    }
  };

  const handleToggleActions = async (nextShowActions) => {
    setShowActions(nextShowActions);
    setNotice(null);
    setError(null);
    try {
      const db = getDatabase();
      await setNotificationShowActionsPreference(db, nextShowActions);
      await runReliabilityCheckAndReconcile(db).catch(() => {});
    } catch (err) {
      setShowActions(!nextShowActions);
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save notification actions setting.'
      );
    }
  };

  const handleSendTest = async () => {
    setError(null);
    setNotice(null);
    setIsSendingTest(true);
    try {
      const perm = await expoNotificationAdapter.getPermissionStatus();
      if (!perm.granted) {
        const requested = await expoNotificationAdapter.requestPermission();
        if (!requested.granted) {
          setError('Notification permission is required to send a test alert.');
          return;
        }
      }

      const soundSettings = await getNotificationSoundSettings(getDatabase());
      const triggerDate = new Date(Date.now() + 2000);

      await expoNotificationAdapter.scheduleOneTime({
        triggerDate,
        title: previewContent.title,
        subtitle: previewContent.subtitle,
        body: previewContent.body,
        data: { isPreviewTest: true },
        soundMode: soundSettings.soundMode,
        vibrate: soundSettings.vibrate,
        showActions,
      });

      setNotice('Test notification scheduled — it will appear in ~2 seconds.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to schedule test notification.'
      );
    } finally {
      setIsSendingTest(false);
    }
  };

  const isPrivate = styleMode === NOTIFICATION_PRESENTATION_STYLES.PRIVATE;

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
      edges={['top', 'bottom']}
    >
      <ScreenHeader
        title="Notification appearance"
        leftIcon="arrow_back"
        onLeftPress={() => router.back()}
        bordered
      />

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{
            padding: spacing.lg,
            gap: spacing.lg,
            paddingBottom: spacing.section,
          }}
        >
          {error ? (
            <Card tone="error" bordered={false}>
              <Text
                style={[typography.bodySm, { color: colors.onErrorContainer }]}
              >
                {error}
              </Text>
            </Card>
          ) : null}

          {notice ? (
            <Card tone="success" bordered={false}>
              <Text
                style={[
                  typography.bodySm,
                  { color: colors.onSuccessContainer },
                ]}
              >
                {notice}
              </Text>
            </Card>
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <View style={styles.sectionTop}>
              <Text style={typography.labelMd}>Live notification preview</Text>
              <Badge
                label={isPrivate ? 'Lock-screen safe' : 'Shows details'}
                tone={isPrivate ? 'success' : 'warning'}
              />
            </View>

            <Card
              tone={isPrivate ? 'high' : 'lowest'}
              borderColor={colors.outlineVariant}
              style={{ gap: spacing.md }}
            >
              <View style={styles.bannerRow}>
                <View
                  style={[
                    styles.appBadge,
                    {
                      backgroundColor: colors.primaryContainer,
                      borderRadius: radii.md,
                    },
                  ]}
                >
                  <AppIcon
                    name={isPrivate ? 'lock' : 'notifications_active'}
                    size={20}
                    color={colors.onPrimaryContainer}
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <View style={styles.bannerMeta}>
                    <Text
                      style={[
                        typography.labelSm,
                        { color: colors.onSurfaceVariant },
                      ]}
                      numberOfLines={1}
                    >
                      {previewContent.subtitle
                        ? `RemindMe · ${previewContent.subtitle}`
                        : 'RemindMe'}
                    </Text>
                    <Text style={typography.monoSm}>now</Text>
                  </View>

                  <Text
                    style={[typography.titleMd, { marginTop: 2 }]}
                    numberOfLines={1}
                  >
                    {previewContent.title}
                  </Text>
                  <Text
                    style={[typography.bodySm, { marginTop: 2 }]}
                    numberOfLines={2}
                  >
                    {previewContent.body}
                  </Text>
                </View>
              </View>

              {showActions ? (
                <View style={styles.previewActionsRow}>
                  <View
                    style={[
                      styles.previewActionChip,
                      {
                        backgroundColor: colors.secondaryContainer,
                        borderRadius: radii.md,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        typography.labelSm,
                        { color: colors.onSecondaryContainer },
                      ]}
                    >
                      Acknowledge
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.previewActionChip,
                      {
                        backgroundColor: colors.surfaceContainer,
                        borderColor: colors.outlineVariant,
                        borderWidth: 1,
                        borderRadius: radii.md,
                      },
                    ]}
                  >
                    <Text
                      style={[typography.labelSm, { color: colors.onSurface }]}
                    >
                      Remind in 15m
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.previewActionChip,
                      {
                        backgroundColor: colors.primary,
                        borderRadius: radii.md,
                      },
                    ]}
                  >
                    <Text
                      style={[typography.labelSm, { color: colors.onPrimary }]}
                    >
                      Complete
                    </Text>
                  </View>
                </View>
              ) : null}
            </Card>
          </View>

          <View style={{ gap: spacing.sm }}>
            <Text style={typography.labelMd}>Presentation style</Text>
            {NOTIFICATION_PRESENTATION_OPTIONS.map((option) => {
              const selected = styleMode === option.value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => handleSelectStyle(option.value)}
                  accessibilityRole="radio"
                  style={[
                    styles.radioCard,
                    {
                      backgroundColor: selected
                        ? colors.primaryContainer
                        : colors.surfaceContainerLow,
                      borderColor: selected
                        ? colors.primary
                        : colors.outlineVariant,
                      borderRadius: radii.lg,
                      padding: spacing.md,
                    },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        typography.titleMd,
                        {
                          color: selected
                            ? colors.onPrimaryContainer
                            : colors.onSurface,
                        },
                      ]}
                    >
                      {option.label}
                    </Text>
                    <Text
                      style={[
                        typography.bodySm,
                        {
                          color: selected
                            ? colors.onPrimaryContainer
                            : colors.onSurfaceVariant,
                          marginTop: 2,
                        },
                      ]}
                    >
                      {option.description}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.radioOuter,
                      {
                        borderColor: selected
                          ? colors.onPrimaryContainer
                          : colors.outline,
                      },
                    ]}
                  >
                    {selected ? (
                      <View
                        style={[
                          styles.radioInner,
                          { backgroundColor: colors.onPrimaryContainer },
                        ]}
                      />
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>

          <Card tone="low" style={{ gap: spacing.sm }}>
            <ToggleRow
              title="Quick action buttons"
              subtitle="Include Acknowledge, Remind in 15m, and Complete buttons on alerts"
              value={showActions}
              onValueChange={handleToggleActions}
            />
          </Card>

          <Button
            label={
              isSendingTest
                ? 'Scheduling test alert…'
                : 'Send test notification'
            }
            icon="notifications_active"
            variant="primary"
            size="lg"
            fullWidth
            disabled={isSendingTest}
            onPress={handleSendTest}
          />

          <Text style={[typography.bodySm, { textAlign: 'center' }]}>
            Final banner layout and lock-screen redaction are controlled by
            Android and iOS system settings.
          </Text>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bannerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  appBadge: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  previewActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  previewActionChip: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
