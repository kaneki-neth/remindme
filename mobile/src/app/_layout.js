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
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { getDatabase, initializeDatabase } from '../database/client';
import { handleNotificationResponse } from '../features/notifications/actions';
import { runReliabilityCheckAndReconcile } from '../features/notifications/reliability';
import {
  configureForegroundHandler,
  expoNotificationAdapter,
} from '../services/notifications/expoNotificationAdapter';
import { colors, radii, spacing, typography } from '../theme';

export default function RootLayout() {
  const [status, setStatus] = useState('loading');
  const [errorMessage, setErrorMessage] = useState(null);

  const startDatabase = useCallback(async () => {
    setStatus('loading');
    setErrorMessage(null);

    try {
      await initializeDatabase();
      await configureForegroundHandler().catch(() => {
        // Notification handler setup failure should not block local database access.
      });
      setStatus('ready');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to open local database.');
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    startDatabase();
  }, [startDatabase]);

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

    // Reconcile rolling schedules and detect timezone/permission changes on launch and foreground resume.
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
          <ActivityIndicator size="large" color={colors.primary} />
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
            <Pressable style={styles.retryButton} onPress={startDatabase}>
              <Text style={styles.retryButtonText}>Retry</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.textPrimary,
          headerShadowVisible: false,
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="reminders/new" options={{ title: 'New Reminder' }} />
        <Stack.Screen name="reminders/[id]/index" options={{ title: 'Reminder Details' }} />
        <Stack.Screen name="reminders/[id]/edit" options={{ title: 'Edit Reminder' }} />
        <Stack.Screen name="tasks/new" options={{ title: 'New Task' }} />
        <Stack.Screen name="tasks/[id]/index" options={{ title: 'Task Details' }} />
        <Stack.Screen name="tasks/[id]/edit" options={{ title: 'Edit Task' }} />
      </Stack>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  statusText: {
    ...typography.body,
    marginTop: spacing.md,
  },
  errorCard: {
    width: '100%',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.lg,
  },
  errorTitle: {
    ...typography.heading,
    color: colors.danger,
    marginBottom: spacing.sm,
  },
  errorBody: {
    ...typography.body,
    marginBottom: spacing.md,
  },
  retryButton: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.sm,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 15,
  },
});
