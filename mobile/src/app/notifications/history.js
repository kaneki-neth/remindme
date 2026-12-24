import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppIcon,
  Card,
  EmptyState,
  ScreenHeader,
} from '../../components/ui';
import { getDatabase } from '../../database/client';
import {
  listRecentNotificationEvents,
  NOTIFICATION_EVENT_TYPES,
} from '../../repositories/notificationEventRepository';
import { useTheme } from '../../theme';
import {
  formatShortDate,
  formatTimeOnly,
  isSameLocalDay,
} from '../../utils/datetime';

const EVENT_META = {
  [NOTIFICATION_EVENT_TYPES.ACKNOWLEDGED]: {
    title: 'Reminder acknowledged',
    icon: 'visibility',
    tone: 'warning',
  },
  [NOTIFICATION_EVENT_TYPES.SNOOZED]: {
    title: 'Remind again scheduled',
    icon: 'snooze',
    tone: 'secondary',
  },
  [NOTIFICATION_EVENT_TYPES.SCHEDULED]: {
    title: 'Notification scheduled',
    icon: 'notifications_active',
    tone: 'primary',
  },
  [NOTIFICATION_EVENT_TYPES.SCHEDULING_FAILED]: {
    title: 'Scheduling failure',
    icon: 'error',
    tone: 'error',
  },
  [NOTIFICATION_EVENT_TYPES.CANCELLED]: {
    title: 'Notification cancelled',
    icon: 'notifications_off',
    tone: 'neutral',
  },
  [NOTIFICATION_EVENT_TYPES.ACTION_RECEIVED]: {
    title: 'Action received',
    icon: 'check_circle',
    tone: 'success',
  },
  [NOTIFICATION_EVENT_TYPES.PLANNED]: {
    title: 'Alert planned',
    icon: 'schedule',
    tone: 'neutral',
  },
};

export default function NotificationHistoryScreen() {
  const { colors, typography, radii, spacing } = useTheme();
  const [events, setEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadEvents = useCallback(async () => {
    setError(null);
    setIsLoading(true);
    try {
      const rows = await listRecentNotificationEvents(getDatabase(), {
        limit: 60,
      });
      setEvents(rows);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load notification log.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadEvents();
    }, [loadEvents])
  );

  const getToneColors = (tone) => {
    switch (tone) {
      case 'error':
        return { bg: colors.errorContainer, fg: colors.error };
      case 'warning':
        return { bg: colors.warningContainer, fg: colors.warning };
      case 'success':
        return { bg: colors.successContainer, fg: colors.success };
      case 'primary':
        return { bg: colors.primaryContainer, fg: colors.onPrimaryContainer };
      case 'secondary':
        return {
          bg: colors.secondaryContainer,
          fg: colors.onSecondaryContainer,
        };
      default:
        return { bg: colors.surfaceContainerHigh, fg: colors.onSurfaceVariant };
    }
  };

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
      edges={['top', 'bottom']}
    >
      <ScreenHeader
        title="Notification history"
        leftIcon="arrow_back"
        onLeftPress={() => router.back()}
        bordered
      />

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={events}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{
            padding: spacing.lg,
            gap: spacing.md,
            paddingBottom: spacing.section,
          }}
          ListHeaderComponent={
            <View style={{ marginBottom: spacing.xs }}>
              <Text style={typography.bodySm}>
                Local log of scheduling events and your actions. OS delivery and
                read status are not tracked.
              </Text>
              {error ? (
                <Text
                  style={[
                    typography.bodySm,
                    { color: colors.error, marginTop: spacing.xs },
                  ]}
                >
                  {error}
                </Text>
              ) : null}
            </View>
          }
          renderItem={({ item }) => {
            const meta = EVENT_META[item.eventType] ?? {
              title: item.eventType,
              icon: 'notifications',
              tone: 'neutral',
            };
            const toneColors = getToneColors(meta.tone);
            const isError = meta.tone === 'error';
            const timeLabel = isSameLocalDay(item.occurredAtUtc, new Date())
              ? formatTimeOnly(item.occurredAtUtc, { hour12: false })
              : formatShortDate(item.occurredAtUtc);

            return (
              <Card
                tone="low"
                borderColor={isError ? colors.error : colors.outlineVariant}
                onPress={
                  item.reminderId
                    ? () => router.push(`/reminders/${item.reminderId}`)
                    : undefined
                }
                style={styles.eventCard}
              >
                <View
                  style={[
                    styles.iconBadge,
                    {
                      backgroundColor: toneColors.bg,
                      borderRadius: radii.pill,
                    },
                  ]}
                >
                  <AppIcon name={meta.icon} size={20} color={toneColors.fg} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.topRow}>
                    <Text
                      style={[
                        typography.titleMd,
                        {
                          flex: 1,
                          color: isError ? colors.error : colors.onSurface,
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {meta.title}
                    </Text>
                    <Text style={typography.monoSm}>{timeLabel}</Text>
                  </View>
                  <Text
                    style={[typography.bodySm, { marginTop: 2 }]}
                    numberOfLines={2}
                  >
                    {[item.reminderTitle, item.details]
                      .filter(Boolean)
                      .join(' · ') || 'Local notification event'}
                  </Text>
                </View>
              </Card>
            );
          }}
          ListEmptyComponent={
            <EmptyState
              icon="history"
              title="No notification events yet"
              body="Scheduled alerts, acknowledgments, postponed alerts, and any scheduling failures will appear here."
            />
          }
        />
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
  eventCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  iconBadge: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
});
