import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as Font from 'expo-font';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import {
  RedHatText_600SemiBold,
  RedHatText_700Bold,
} from '@expo-google-fonts/red-hat-text';
import {
  RadioCanadaBig_400Regular,
  RadioCanadaBig_500Medium,
  RadioCanadaBig_600SemiBold,
} from '@expo-google-fonts/radio-canada-big';
import { FiraCode_500Medium } from '@expo-google-fonts/fira-code';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { TourOverlay } from '../components/TourOverlay';
import { UpdateBanner } from '../components/UpdateBanner';
import { getDatabase, initializeDatabase } from '../database/client';
import { TourProvider } from '../features/onboarding/TourProvider';
import {
  acknowledgeReminder,
  completeReminder,
  handleNotificationResponse,
  snoozeReminder,
} from '../features/notifications/actions';
import { runReliabilityCheckAndReconcile } from '../features/notifications/reliability';
import {
  getNotificationFullScreenAlarmPreference,
  getNotificationSoundSettings,
} from '../features/notifications/scheduler';
import { NOTIFICATION_SOUND_MODES } from '../domain/notifications/sound';
import { SNOOZE_PRESETS } from '../domain/notifications/snooze';
import {
  dismissAndroidDisplayedNotification,
  getInitialAndroidAlarmNotification,
  subscribeAndroidAlarmEvents,
} from '../services/notifications/androidAlarmAdapter';
import {
  configureForegroundHandler,
  expoNotificationAdapter,
  NOTIFICATION_ACTION_IDS,
} from '../services/notifications/expoNotificationAdapter';
import {
  colors as defaultColors,
  radii,
  spacing,
  ThemeProvider,
  typography as defaultTypography,
  useTheme,
} from '../theme';

SplashScreen.preventAutoHideAsync().catch(() => {
  // Ignore if splash screen was already hidden or unsupported in current environment.
});

function ThemedRootStack() {
  const { colors, isDark } = useTheme();

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="reminders/new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="reminders/[id]/index" />
        <Stack.Screen name="reminders/[id]/edit" options={{ presentation: 'modal' }} />
        <Stack.Screen
          name="reminders/[id]/alarm"
          options={{ presentation: 'fullScreenModal' }}
        />
        <Stack.Screen name="tasks/new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="tasks/[id]/index" />
        <Stack.Screen name="tasks/[id]/edit" options={{ presentation: 'modal' }} />
        <Stack.Screen name="categories/index" />
        <Stack.Screen name="notifications/history" />
        <Stack.Screen name="notifications/appearance" />
        <Stack.Screen name="notifications/settings" />
        <Stack.Screen name="profile/index" />
      </Stack>
      <UpdateBanner />
      <TourOverlay />
    </>
  );
}

export default function RootLayout() {
  const [status, setStatus] = useState('loading');
  const [fontsLoaded, setFontsLoaded] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const startApp = useCallback(async () => {
    setStatus('loading');
    setErrorMessage(null);

    try {
      const [fontResult] = await Promise.all([
        Font.loadAsync({
          ...MaterialIcons.font,
          RedHatText_600SemiBold,
          RedHatText_700Bold,
          RadioCanadaBig_400Regular,
          RadioCanadaBig_500Medium,
          RadioCanadaBig_600SemiBold,
          FiraCode_500Medium,
        })
          .then(() => true)
          .catch(() => false),
        initializeDatabase(),
      ]);

      setFontsLoaded(fontResult);
      const soundSettings = await getNotificationSoundSettings(
        getDatabase()
      ).catch(() => ({ soundMode: NOTIFICATION_SOUND_MODES.DEFAULT }));
      await configureForegroundHandler({
        playSound: soundSettings.soundMode !== NOTIFICATION_SOUND_MODES.SILENT,
      }).catch(() => {
        // Notification handler setup failure should not block local database access.
      });
      setStatus('ready');
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Unable to open local database.'
      );
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    startApp();
  }, [startApp]);

  useEffect(() => {
    if (status === 'ready' || status === 'error') {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [status]);

  useEffect(() => {
    if (status !== 'ready') {
      return undefined;
    }

    const processResponse = async (response) => {
      if (!response) {
        return;
      }
      try {
        const db = getDatabase();
        const result = await handleNotificationResponse(db, response);
        const sourceId = response.notification?.request?.identifier ?? null;
        if (sourceId) {
          await expoNotificationAdapter.dismissNotification(sourceId);
        }
        expoNotificationAdapter.clearLastNotificationResponse();

        // Only open/navigate when the user taps the notification body itself;
        // action buttons (Acknowledge, Remind in 15m, Complete) execute and auto-close.
        const isDefaultTap =
          response.actionIdentifier === NOTIFICATION_ACTION_IDS.DEFAULT;
        if (result.handled && result.reminderId && isDefaultTap) {
          const alarmEnabled =
            await getNotificationFullScreenAlarmPreference(db).catch(() => false);
          if (alarmEnabled) {
            router.push(`/reminders/${result.reminderId}/alarm`);
          } else {
            router.push(`/reminders/${result.reminderId}`);
          }
        }
      } catch {
        // Avoid crashing root layout if a stale notification references a deleted reminder.
      }
    };

    const handleAndroidAlarm = async ({ actionId, reminderId, notificationId }) => {
      if (!reminderId) {
        return;
      }
      try {
        const db = getDatabase();
        if (actionId === NOTIFICATION_ACTION_IDS.ACKNOWLEDGE) {
          await acknowledgeReminder(db, reminderId);
          await dismissAndroidDisplayedNotification(notificationId);
          return;
        }
        if (actionId === NOTIFICATION_ACTION_IDS.SNOOZE_15M) {
          await snoozeReminder(db, reminderId, {
            preset: SNOOZE_PRESETS.FIFTEEN_MINUTES,
          });
          await dismissAndroidDisplayedNotification(notificationId);
          return;
        }
        if (actionId === NOTIFICATION_ACTION_IDS.COMPLETE) {
          await completeReminder(db, reminderId);
          await dismissAndroidDisplayedNotification(notificationId);
          return;
        }
        router.push({
          pathname: `/reminders/${reminderId}/alarm`,
          params: notificationId ? { notificationId } : {},
        });
      } catch {
        // Ignore stale alarm notification events.
      }
    };

    const initialResponse = expoNotificationAdapter.getLastNotificationResponse();
    if (initialResponse) {
      processResponse(initialResponse);
    }

    getInitialAndroidAlarmNotification()
      .then((initialAlarm) => {
        const reminderId = initialAlarm?.notification?.data?.reminderId;
        if (reminderId) {
          handleAndroidAlarm({
            actionId: initialAlarm?.pressAction?.id ?? 'default',
            reminderId,
            notificationId: initialAlarm?.notification?.id ?? null,
          });
        }
      })
      .catch(() => {});

    const receivedSubscription = expoNotificationAdapter.addReceivedListener(
      async (notification) => {
        const reminderId = notification?.request?.content?.data?.reminderId;
        if (!reminderId) {
          return;
        }
        const alarmEnabled = await getNotificationFullScreenAlarmPreference(
          getDatabase()
        ).catch(() => false);
        if (alarmEnabled) {
          const notifId = notification?.request?.identifier ?? null;
          router.push({
            pathname: `/reminders/${reminderId}/alarm`,
            params: notifId ? { notificationId: notifId } : {},
          });
        }
      }
    );

    const subscription = expoNotificationAdapter.addResponseListener(processResponse);
    const unsubscribeAndroidAlarm = subscribeAndroidAlarmEvents(handleAndroidAlarm);

    runReliabilityCheckAndReconcile(getDatabase()).catch(() => {
      // Reliability check failures should not block app startup.
    });

    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        runReliabilityCheckAndReconcile(getDatabase()).catch(() => {
          // Best-effort foreground reliability check.
        });
      }
    });

    return () => {
      receivedSubscription.remove();
      subscription.remove();
      unsubscribeAndroidAlarm();
      appStateSubscription.remove();
    };
  }, [status]);

  if (status === 'loading') {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.centered}>
          <StatusBar style="dark" />
          <ActivityIndicator size="large" color={defaultColors.primary} />
          <Text style={styles.statusText}>Initializing local storage…</Text>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  if (status === 'error') {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.centered}>
          <StatusBar style="dark" />
          <View style={styles.errorCard}>
            <Text style={styles.errorTitle}>Local database failed to start</Text>
            <Text style={styles.errorBody}>{errorMessage}</Text>
            <Pressable style={styles.retryButton} onPress={startApp}>
              <Text style={styles.retryButtonText}>Retry</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider db={getDatabase()} fontsLoaded={fontsLoaded}>
        <TourProvider>
          <ThemedRootStack />
        </TourProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    backgroundColor: defaultColors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  statusText: {
    ...defaultTypography.bodyMd,
    marginTop: spacing.md,
  },
  errorCard: {
    width: '100%',
    backgroundColor: defaultColors.surfaceContainerLow,
    borderColor: defaultColors.outlineVariant,
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.lg,
  },
  errorTitle: {
    ...defaultTypography.titleMd,
    color: defaultColors.error,
    marginBottom: spacing.sm,
  },
  errorBody: {
    ...defaultTypography.bodyMd,
    marginBottom: spacing.md,
  },
  retryButton: {
    alignSelf: 'flex-start',
    backgroundColor: defaultColors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
  },
  retryButtonText: {
    color: defaultColors.onPrimary,
    fontWeight: '600',
    fontSize: 14,
  },
});
