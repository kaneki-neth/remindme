import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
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
  Chip,
  EmptyState,
  ScreenHeader,
} from '../../components/ui';
import { getDatabase } from '../../database/client';
import {
  collapseNotificationEventBursts,
  filterNotificationEvents,
  formatNotificationEventDetails,
  NOTIFICATION_HISTORY_FILTERS,
} from '../../domain/notifications/history';
import {
  clearNotificationEvents,
  listRecentNotificationEvents,
  NOTIFICATION_EVENT_TYPES,
} from '../../repositories/notificationEventRepository';
import { useTheme } from '../../theme';
import { formatEventTimestamp } from '../../utils/datetime';

const FILTER_OPTIONS = [
  { key: NOTIFICATION_HISTORY_FILTERS.ALL, label: 'All' },
  { key: NOTIFICATION_HISTORY_FILTERS.ACTIONS, label: 'Actions' },
  { key: NOTIFICATION_HISTORY_FILTERS.SCHEDULED, label: 'Scheduled' },
  { key: NOTIFICATION_HISTORY_FILTERS.ERRORS, label: 'Errors' },
];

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
  const [activeFilter, setActiveFilter] = useState(
    NOTIFICATION_HISTORY_FILTERS.ALL
  );
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadEvents = useCallback(async () => {
    setError(null);
    setIsLoading(true);
    try {
      const rows = await listRecentNotificationEvents(getDatabase(), {
        limit: 120,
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

  const now = useMemo(() => new Date(), [events]);

  const displayedEvents = useMemo(() => {
    const collapsed = collapseNotificationEventBursts(events);
    return filterNotificationEvents(collapsed, activeFilter);
  }, [events, activeFilter]);

  const handleClearHistory = () => {
    Alert.alert(
      'Clear notification history?',
      'This removes past notification logs from this device. Active reminders and scheduled alerts are not affected.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            try {
              await clearNotificationEvents(getDatabase());
              setEvents([]);
            } catch (err) {
              setError(
                err instanceof Error
                  ? err.message
                  : 'Unable to clear notification log.'
              );
            }
          },
        },
      ]
    );
  };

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
        rightElement={
          events.length > 0 ? (
            <Button
              label="Clear"
              variant="outlined"
              size="sm"
              onPress={handleClearHistory}
            />
          ) : null
        }
      />

      <View
        style={{
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.sm,
          paddingBottom: spacing.xs,
        }}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {FILTER_OPTIONS.map((opt) => (
            <Chip
              key={opt.key}
              label={opt.label}
              selected={activeFilter === opt.key}
              onPress={() => setActiveFilter(opt.key)}
            />
          ))}
        </ScrollView>
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={displayedEvents}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{
            padding: spacing.lg,
            paddingTop: spacing.sm,
            gap: spacing.md,
            paddingBottom: spacing.section,
          }}
          ListHeaderComponent={
            <View style={{ marginBottom: spacing.xs }}>
              <Text style={typography.bodySm}>
                Local log of scheduling events and your actions. Consecutive
                system updates are grouped automatically.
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
            const timeLabel = formatEventTimestamp(item.occurredAtUtc, now);
            const formattedDetails = formatNotificationEventDetails(
              item.details,
              now
            );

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
                    <View style={styles.titleRow}>
                      <Text
                        style={[
                          typography.titleMd,
                          {
                            flexShrink: 1,
                            color: isError ? colors.error : colors.onSurface,
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {meta.title}
                      </Text>
                      {item.groupedCount > 1 ? (
                        <Badge label={`×${item.groupedCount}`} tone="neutral" />
                      ) : null}
                    </View>
                    <Text style={typography.monoSm}>{timeLabel}</Text>
                  </View>
                  <Text
                    style={[typography.bodySm, { marginTop: 2 }]}
                    numberOfLines={2}
                  >
                    {[item.reminderTitle, formattedDetails]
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
              title={
                activeFilter === NOTIFICATION_HISTORY_FILTERS.ALL
                  ? 'No notification events yet'
                  : 'No matching notification events'
              }
              body={
                activeFilter === NOTIFICATION_HISTORY_FILTERS.ALL
                  ? 'Scheduled alerts, acknowledgments, postponed alerts, and any scheduling failures will appear here.'
                  : 'Try switching to another filter chip above.'
              }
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
  chipRow: {
    gap: 8,
    paddingVertical: 2,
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
  titleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
});
