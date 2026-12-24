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
import { getDatabase, initializeDatabase } from '../database/client';
import { handleNotificationResponse } from '../features/notifications/actions';
import { runReliabilityCheckAndReconcile } from '../features/notifications/reliability';
import { getNotificationSoundSettings } from '../features/notifications/scheduler';
import { NOTIFICATION_SOUND_MODES } from '../domain/notifications/sound';
import {
  configureForegroundHandler,
  expoNotificationAdapter,
} from '../services/notifications/expoNotificationAdapter';
import {
  colors as defaultColors,
  radii,
  spacing,
  ThemeProvider,
  typography as defaultTypography,
  useTheme,
} from '../theme';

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
        <Stack.Screen name="tasks/new" options={{ presentation: 'modal' }} />
        <Stack.Screen name="tasks/[id]/index" />
        <Stack.Screen name="tasks/[id]/edit" options={{ presentation: 'modal' }} />
        <Stack.Screen name="categories/index" />
        <Stack.Screen name="notifications/history" />
        <Stack.Screen name="notifications/appearance" />
        <Stack.Screen name="profile/index" />
      </Stack>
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
    if (status !== 'ready') {
      return undefined;
    }

    const processResponse = async (response) => {
      if (!response) {
        return;
      }
      try {
        const result = await handleNotificationResponse(getDatabase(), response);
        expoNotificationAdapter.clearLastNotificationResponse();
        if (result.handled && result.reminderId) {
          router.push(`/reminders/${result.reminderId}`);
        }
      } catch {
        // Avoid crashing root layout if a stale notification references a deleted reminder.
      }
    };

    const initialResponse = expoNotificationAdapter.getLastNotificationResponse();
    if (initialResponse) {
      processResponse(initialResponse);
    }

    const subscription = expoNotificationAdapter.addResponseListener(processResponse);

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
      subscription.remove();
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
        <ThemedRootStack />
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
