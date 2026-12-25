import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ReminderCard } from '../../components/ReminderCard';
import { TourTarget } from '../../components/TourTarget';
import {
  AppIcon,
  Button,
  Chip,
  EmptyState,
  ScreenHeader,
} from '../../components/ui';
import { getDatabase } from '../../database/client';
import { isUpcomingActiveSnooze } from '../../domain/notifications/snooze';
import { REMINDER_STATUSES } from '../../domain/reminders/constants';
import { OCCURRENCE_STATUSES } from '../../domain/reminders/occurrenceState';
import { listCategories } from '../../repositories/categoryRepository';
import { getLatestOccurrenceForReminder } from '../../repositories/occurrenceRepository';
import { listReminders } from '../../repositories/reminderRepository';
import { getLatestActiveSnooze } from '../../repositories/snoozeRepository';
import { useTheme } from '../../theme';
import { isSameLocalDay } from '../../utils/datetime';

const STATE_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'active_alerts', label: 'Active alerts' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'today', label: 'Today' },
  { key: 'acknowledged', label: 'Acknowledged' },
  { key: REMINDER_STATUSES.COMPLETED, label: 'Completed' },
  { key: REMINDER_STATUSES.ARCHIVED, label: 'Archived' },
];

const VALID_FILTER_KEYS = new Set(STATE_FILTERS.map((f) => f.key));

export default function RemindersScreen() {
  const { colors, typography, radii, spacing } = useTheme();
  const { filter } = useLocalSearchParams();
  const requestedFilter = Array.isArray(filter) ? filter[0] : filter;
  const [stateFilter, setStateFilter] = useState(
    requestedFilter && VALID_FILTER_KEYS.has(requestedFilter)
      ? requestedFilter
      : 'all'
  );
  const [categoryId, setCategoryId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [reminders, setReminders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [statusMap, setStatusMap] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (requestedFilter && VALID_FILTER_KEYS.has(requestedFilter)) {
      setStateFilter(requestedFilter);
    }
  }, [requestedFilter]);

  const loadData = useCallback(async () => {
    setError(null);
    setIsLoading(true);
    try {
      const db = getDatabase();
      const [allRows, categoryRows] = await Promise.all([
        listReminders(db, { status: null }),
        listCategories(db),
      ]);

      const nowSnapshot = new Date();
      const activeRows = allRows.filter(
        (r) => r.status === REMINDER_STATUSES.ACTIVE
      );
      const entries = await Promise.all(
        activeRows.map(async (r) => {
          const [occ, snooze] = await Promise.all([
            getLatestOccurrenceForReminder(db, r.id),
            getLatestActiveSnooze(db, r.id),
          ]);
          const hasUpcomingSnooze = isUpcomingActiveSnooze(snooze, nowSnapshot);
          return [
            r.id,
            {
              isAcknowledged: occ?.status === OCCURRENCE_STATUSES.ACKNOWLEDGED,
              isSnoozed: hasUpcomingSnooze,
              snoozedUntilUtc: hasUpcomingSnooze ? snooze.snoozedUntilUtc : null,
            },
          ];
        })
      );

      setReminders(allRows);
      setCategories(categoryRows);
      setStatusMap(Object.fromEntries(entries));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reminders.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const now = useMemo(() => new Date(), [reminders]);

  const counts = useMemo(() => {
    const active = reminders.filter((r) => r.status === REMINDER_STATUSES.ACTIVE);
    const activeAlerts = active.filter((r) => statusMap[r.id]?.isSnoozed);
    const overdue = active.filter(
      (r) =>
        !statusMap[r.id]?.isSnoozed &&
        r.dueAtUtc &&
        new Date(r.dueAtUtc).getTime() < now.getTime()
    );
    return {
      active: active.length,
      activeAlerts: activeAlerts.length,
      overdue: overdue.length,
    };
  }, [reminders, statusMap, now]);

  const filteredReminders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = reminders.filter((r) => {
      if (stateFilter === REMINDER_STATUSES.COMPLETED) {
        if (r.status !== REMINDER_STATUSES.COMPLETED) return false;
      } else if (stateFilter === REMINDER_STATUSES.ARCHIVED) {
        if (r.status !== REMINDER_STATUSES.ARCHIVED) return false;
      } else {
        if (r.status !== REMINDER_STATUSES.ACTIVE) return false;
        const meta = statusMap[r.id] ?? {};
        const isOverdue = Boolean(
          !meta.isSnoozed &&
            r.dueAtUtc &&
            new Date(r.dueAtUtc).getTime() < now.getTime()
        );
        const isToday = Boolean(r.dueAtUtc && isSameLocalDay(r.dueAtUtc, now));

        if (stateFilter === 'active_alerts' && !meta.isSnoozed) return false;
        if (stateFilter === 'overdue' && !isOverdue) return false;
        if (stateFilter === 'today' && !isToday) return false;
        if (stateFilter === 'acknowledged' && !meta.isAcknowledged) return false;
      }

      if (categoryId && r.categoryId !== categoryId) {
        return false;
      }

      if (q) {
        const hay = `${r.title} ${r.description ?? ''} ${r.categoryName ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    if (stateFilter === 'active_alerts') {
      return [...matched].sort((a, b) => {
        const aMs = statusMap[a.id]?.snoozedUntilUtc
          ? new Date(statusMap[a.id].snoozedUntilUtc).getTime()
          : Number.POSITIVE_INFINITY;
        const bMs = statusMap[b.id]?.snoozedUntilUtc
          ? new Date(statusMap[b.id].snoozedUntilUtc).getTime()
          : Number.POSITIVE_INFINITY;
        return aMs - bMs;
      });
    }

    return matched;
  }, [reminders, stateFilter, categoryId, searchQuery, statusMap, now]);

  const headerSubtitle =
    counts.activeAlerts > 0
      ? `${counts.active} active · ${counts.activeAlerts} reminding · ${counts.overdue} overdue`
      : `${counts.active} active · ${counts.overdue} overdue`;

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <ScreenHeader
        title="Reminders"
        subtitle={headerSubtitle}
        rightElement={
          <Button
            label="Add"
            icon="add"
            variant="primary"
            size="sm"
            onPress={() => router.push('/reminders/new')}
          />
        }
      />

      <View style={{ paddingHorizontal: spacing.lg, gap: spacing.sm, marginBottom: spacing.md }}>
        <View
          style={[
            styles.searchBox,
            {
              backgroundColor: colors.surfaceContainerLowest,
              borderColor: colors.outlineVariant,
              borderRadius: radii.pill,
              paddingHorizontal: spacing.md,
            },
          ]}
        >
          <AppIcon name="search" size={18} color={colors.onSurfaceVariant} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search reminders"
            placeholderTextColor={colors.onSurfaceVariant}
            style={[
              typography.bodyMd,
              styles.searchInput,
              { color: colors.onSurface },
            ]}
          />
        </View>

        <TourTarget id="reminders-filters">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {STATE_FILTERS.map((f) => (
              <Chip
                key={f.key}
                label={
                  f.key === 'active_alerts' && counts.activeAlerts > 0
                    ? `${f.label} (${counts.activeAlerts})`
                    : f.label
                }
                selected={stateFilter === f.key}
                onPress={() => setStateFilter(f.key)}
              />
            ))}
          </ScrollView>
        </TourTarget>

        {categories.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {categories.map((cat) => (
              <Chip
                key={cat.id}
                label={cat.name}
                tone="secondary"
                selected={categoryId === cat.id}
                onPress={() =>
                  setCategoryId((prev) => (prev === cat.id ? null : cat.id))
                }
              />
            ))}
          </ScrollView>
        ) : null}
      </View>

      {error ? (
        <View
          style={{
            marginHorizontal: spacing.lg,
            marginBottom: spacing.sm,
            backgroundColor: colors.errorContainer,
            padding: spacing.md,
            borderRadius: radii.md,
          }}
        >
          <Text style={[typography.bodySm, { color: colors.onErrorContainer }]}>
            {error}
          </Text>
        </View>
      ) : null}

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={filteredReminders}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{
            paddingHorizontal: spacing.lg,
            paddingBottom: spacing.section,
            gap: spacing.md,
          }}
          renderItem={({ item }) => {
            const meta = statusMap[item.id] ?? {};
            const isOverdue = Boolean(
              item.status === REMINDER_STATUSES.ACTIVE &&
                item.dueAtUtc &&
                new Date(item.dueAtUtc).getTime() < now.getTime()
            );
            return (
              <ReminderCard
                reminder={item}
                isOverdue={isOverdue}
                isAcknowledged={meta.isAcknowledged}
                isSnoozed={meta.isSnoozed}
                snoozedUntilUtc={meta.snoozedUntilUtc}
                onPress={() => router.push(`/reminders/${item.id}`)}
              />
            );
          }}
          ListEmptyComponent={
            <EmptyState
              icon={
                stateFilter === 'active_alerts'
                  ? 'notifications_active'
                  : 'notifications'
              }
              title={
                stateFilter === 'active_alerts'
                  ? 'No active remind-again alerts'
                  : 'No matching reminders'
              }
              body={
                stateFilter === 'active_alerts'
                  ? 'When you set a reminder to Remind me again, your scheduled follow-up will appear here.'
                  : searchQuery || categoryId || stateFilter !== 'all'
                    ? 'Try clearing your search or filter chips.'
                    : 'Create a reminder to store it locally on this device. Works 100% offline.'
              }
              actionLabel={stateFilter === 'all' ? 'Create reminder' : undefined}
              onAction={
                stateFilter === 'all'
                  ? () => router.push('/reminders/new')
                  : undefined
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
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    gap: 8,
    height: 44,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 8,
  },
  chipRow: {
    gap: 8,
    paddingVertical: 2,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
