import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ReminderCard } from '../../components/ReminderCard';
import { ReminderQuickActionsModal } from '../../components/ReminderQuickActionsModal';
import {
  REMINDER_SORT_OPTIONS,
  RemindersFilterModal,
} from '../../components/RemindersFilterModal';
import { TourTarget } from '../../components/TourTarget';
import {
  AppIcon,
  Button,
  Card,
  Chip,
  EmptyState,
  ScreenHeader,
} from '../../components/ui';
import { getDatabase } from '../../database/client';
import { DEFAULT_CURRENCY_CODE } from '../../domain/currency';
import {
  buildMonthlyBillsSummary,
  getMonthUtcBounds,
} from '../../domain/dashboard/spending';
import { isUpcomingActiveSnooze } from '../../domain/notifications/snooze';
import {
  REMINDER_PRIORITIES,
  REMINDER_STATUSES,
} from '../../domain/reminders/constants';
import { OCCURRENCE_STATUSES } from '../../domain/reminders/occurrenceState';
import {
  getReminderTypeInfo,
  VALID_REMINDER_TYPES,
} from '../../domain/reminders/types';
import {
  archiveReminder,
  deleteReminder,
  unarchiveReminder,
} from '../../features/reminders/useCases';
import { getGlobalCurrencyPreference } from '../../features/settings/currency';
import { listCategories } from '../../repositories/categoryRepository';
import {
  getLatestOccurrenceForReminder,
  listCompletedOccurrencesInRange,
} from '../../repositories/occurrenceRepository';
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

const PRIORITY_RANK = {
  [REMINDER_PRIORITIES.URGENT]: 0,
  [REMINDER_PRIORITIES.HIGH]: 1,
  [REMINDER_PRIORITIES.NORMAL]: 2,
  [REMINDER_PRIORITIES.LOW]: 3,
};

export default function RemindersScreen() {
  const { colors, typography, radii, spacing } = useTheme();
  const { filter, type: typeParam } = useLocalSearchParams();
  const requestedFilter = Array.isArray(filter) ? filter[0] : filter;
  const requestedType = Array.isArray(typeParam) ? typeParam[0] : typeParam;
  const [stateFilter, setStateFilter] = useState(
    requestedFilter && VALID_FILTER_KEYS.has(requestedFilter)
      ? requestedFilter
      : 'all'
  );
  const [typeFilter, setTypeFilter] = useState(
    requestedType && VALID_REMINDER_TYPES.includes(requestedType)
      ? requestedType
      : null
  );
  const [categoryId, setCategoryId] = useState(null);
  const [sortBy, setSortBy] = useState('soonest');
  const [showFiltersModal, setShowFiltersModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [reminders, setReminders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [statusMap, setStatusMap] = useState({});
  const [monthlyOccurrences, setMonthlyOccurrences] = useState([]);
  const [currencyCode, setCurrencyCode] = useState(DEFAULT_CURRENCY_CODE);
  const [quickActionTarget, setQuickActionTarget] = useState(null);
  const [isMutating, setIsMutating] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (requestedFilter && VALID_FILTER_KEYS.has(requestedFilter)) {
      setStateFilter(requestedFilter);
      router.setParams({ filter: '' });
    }
  }, [requestedFilter]);

  useEffect(() => {
    if (requestedType && VALID_REMINDER_TYPES.includes(requestedType)) {
      setTypeFilter(requestedType);
      router.setParams({ type: '' });
    }
  }, [requestedType]);

  const loadData = useCallback(async () => {
    setError(null);
    setIsLoading(true);
    try {
      const db = getDatabase();
      const { startUtc, endUtc } = getMonthUtcBounds(new Date());
      const [allRows, categoryRows, savedCurrency, completedThisMonth] =
        await Promise.all([
          listReminders(db, { status: null }),
          listCategories(db),
          getGlobalCurrencyPreference(db),
          listCompletedOccurrencesInRange(db, startUtc, endUtc),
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
      setCurrencyCode(savedCurrency);
      setMonthlyOccurrences(completedThisMonth);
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

  const handleArchiveReminder = async (reminder) => {
    setIsMutating(true);
    try {
      await archiveReminder(getDatabase(), reminder.id);
      setQuickActionTarget(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to archive reminder.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleUnarchiveReminder = async (reminder) => {
    setIsMutating(true);
    try {
      await unarchiveReminder(getDatabase(), reminder.id);
      setQuickActionTarget(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to unarchive reminder.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleDeleteReminder = async (reminder) => {
    setIsMutating(true);
    try {
      await deleteReminder(getDatabase(), reminder.id);
      setQuickActionTarget(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete reminder.');
    } finally {
      setIsMutating(false);
    }
  };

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

      if (typeFilter && (r.reminderType ?? 'general') !== typeFilter) {
        return false;
      }

      if (q) {
        const meta = r.typeMetadata ?? {};
        const typeInfo = getReminderTypeInfo(r.reminderType);
        const hay = [
          r.title,
          r.description,
          r.categoryName,
          r.reminderType,
          typeInfo?.label,
          typeInfo?.shortLabel,
          meta.provider,
          meta.accountReference,
          meta.manageUrl,
          meta.dosage,
          meta.instructions,
          meta.personName,
          meta.assetName,
          meta.intervalNote,
          meta.serviceProvider,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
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

    if (sortBy === 'priority') {
      return [...matched].sort((a, b) => {
        const rankDiff =
          (PRIORITY_RANK[a.priority] ?? 2) - (PRIORITY_RANK[b.priority] ?? 2);
        if (rankDiff !== 0) return rankDiff;
        const aMs = a.dueAtUtc
          ? new Date(a.dueAtUtc).getTime()
          : Number.POSITIVE_INFINITY;
        const bMs = b.dueAtUtc
          ? new Date(b.dueAtUtc).getTime()
          : Number.POSITIVE_INFINITY;
        return aMs - bMs;
      });
    }

    if (sortBy === 'newest') {
      return [...matched].sort(
        (a, b) =>
          new Date(b.createdAtUtc).getTime() -
          new Date(a.createdAtUtc).getTime()
      );
    }

    return matched;
  }, [reminders, stateFilter, categoryId, typeFilter, sortBy, searchQuery, statusMap, now]);

  const sections = useMemo(() => {
    if (filteredReminders.length === 0) {
      return [];
    }

    // Group by time buckets in the default "All" soonest view for quick scanning
    if (stateFilter === 'all' && sortBy === 'soonest') {
      const overdue = [];
      const today = [];
      const upcoming = [];
      const undated = [];
      const nowMs = now.getTime();

      for (const r of filteredReminders) {
        if (!r.dueAtUtc) {
          undated.push(r);
          continue;
        }
        const dueMs = new Date(r.dueAtUtc).getTime();
        const isSnoozed = Boolean(statusMap[r.id]?.isSnoozed);
        if (!isSnoozed && dueMs < nowMs) {
          overdue.push(r);
        } else if (isSameLocalDay(r.dueAtUtc, now)) {
          today.push(r);
        } else {
          upcoming.push(r);
        }
      }

      const grouped = [];
      if (overdue.length > 0) {
        grouped.push({ key: 'overdue', title: 'Overdue', tone: 'error', data: overdue });
      }
      if (today.length > 0) {
        grouped.push({ key: 'today', title: 'Due today', tone: 'primary', data: today });
      }
      if (upcoming.length > 0) {
        grouped.push({ key: 'upcoming', title: 'Upcoming', tone: 'neutral', data: upcoming });
      }
      if (undated.length > 0) {
        grouped.push({ key: 'undated', title: 'No due date', tone: 'neutral', data: undated });
      }
      return grouped;
    }

    return [{ key: 'flat', title: null, tone: 'neutral', data: filteredReminders }];
  }, [filteredReminders, stateFilter, sortBy, statusMap, now]);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) ?? null,
    [categories, categoryId]
  );

  const selectedTypeInfo = useMemo(
    () => (typeFilter ? getReminderTypeInfo(typeFilter) : null),
    [typeFilter]
  );

  const activeFilterCount =
    (typeFilter ? 1 : 0) +
    (categoryId ? 1 : 0) +
    (sortBy !== 'soonest' ? 1 : 0);

  const hasAnyFilterOrSearch =
    activeFilterCount > 0 ||
    searchQuery.trim().length > 0 ||
    stateFilter !== 'all';

  const handleClearAllFilters = () => {
    setSearchQuery('');
    setTypeFilter(null);
    setCategoryId(null);
    setSortBy('soonest');
    setStateFilter('all');
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await loadData();
    } finally {
      setIsRefreshing(false);
    }
  };

  const financialSummary = useMemo(() => {
    if (typeFilter !== 'bill' && typeFilter !== 'subscription') {
      return null;
    }
    const scoped = reminders.filter((r) => r.reminderType === typeFilter);
    const summary = buildMonthlyBillsSummary(scoped, monthlyOccurrences, {
      currencyCode,
    });
    return summary.hasFinancialReminders ? summary : null;
  }, [typeFilter, reminders, monthlyOccurrences, currencyCode]);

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

      <View style={{ paddingHorizontal: spacing.lg, gap: spacing.sm, marginBottom: spacing.sm }}>
        <View style={styles.searchRow}>
          <View
            style={[
              styles.searchBox,
              {
                flex: 1,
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
              placeholder="Search reminders…"
              placeholderTextColor={colors.onSurfaceVariant}
              style={[
                typography.bodyMd,
                styles.searchInput,
                { color: colors.onSurface },
              ]}
            />
            {searchQuery.length > 0 ? (
              <Pressable
                onPress={() => setSearchQuery('')}
                hitSlop={8}
                accessibilityLabel="Clear search"
              >
                <AppIcon name="close" size={17} color={colors.onSurfaceVariant} />
              </Pressable>
            ) : null}
          </View>

          <Pressable
            onPress={() => setShowFiltersModal(true)}
            accessibilityRole="button"
            accessibilityLabel="Filters and sort"
            style={({ pressed }) => [
              styles.categoryBtn,
              {
                backgroundColor:
                  activeFilterCount > 0
                    ? colors.primaryContainer
                    : colors.surfaceContainerLow,
                borderColor:
                  activeFilterCount > 0 ? 'transparent' : colors.outlineVariant,
                borderRadius: radii.pill,
                paddingHorizontal: spacing.md,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <AppIcon
              name="tune"
              size={18}
              color={
                activeFilterCount > 0
                  ? colors.onPrimaryContainer
                  : colors.onSurfaceVariant
              }
            />
            <Text
              style={[
                typography.labelMd,
                {
                  color:
                    activeFilterCount > 0
                      ? colors.onPrimaryContainer
                      : colors.onSurfaceVariant,
                },
              ]}
            >
              {activeFilterCount > 0 ? `Filters (${activeFilterCount})` : 'Filters'}
            </Text>
          </Pressable>
        </View>

        {activeFilterCount > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.activePillsRow}
          >
            {selectedTypeInfo ? (
              <Pressable
                onPress={() => setTypeFilter(null)}
                style={[
                  styles.activeFilterPill,
                  {
                    backgroundColor: colors.primaryContainer,
                    borderRadius: radii.pill,
                  },
                ]}
              >
                <AppIcon
                  name={selectedTypeInfo.icon}
                  size={14}
                  color={colors.onPrimaryContainer}
                />
                <Text
                  style={[
                    typography.labelSm,
                    { color: colors.onPrimaryContainer },
                  ]}
                >
                  {selectedTypeInfo.shortLabel}
                </Text>
                <AppIcon
                  name="close"
                  size={14}
                  color={colors.onPrimaryContainer}
                />
              </Pressable>
            ) : null}

            {selectedCategory ? (
              <Pressable
                onPress={() => setCategoryId(null)}
                style={[
                  styles.activeFilterPill,
                  {
                    backgroundColor: colors.secondaryContainer,
                    borderRadius: radii.pill,
                  },
                ]}
              >
                <AppIcon
                  name="label"
                  size={14}
                  color={colors.onSecondaryContainer}
                />
                <Text
                  style={[
                    typography.labelSm,
                    { color: colors.onSecondaryContainer },
                  ]}
                >
                  {selectedCategory.name}
                </Text>
                <AppIcon
                  name="close"
                  size={14}
                  color={colors.onSecondaryContainer}
                />
              </Pressable>
            ) : null}

            {sortBy !== 'soonest' ? (
              <Pressable
                onPress={() => setSortBy('soonest')}
                style={[
                  styles.activeFilterPill,
                  {
                    backgroundColor: colors.surfaceContainerHigh,
                    borderRadius: radii.pill,
                  },
                ]}
              >
                <Text
                  style={[typography.labelSm, { color: colors.onSurface }]}
                >
                  Sort:{' '}
                  {REMINDER_SORT_OPTIONS.find((o) => o.value === sortBy)?.label}
                </Text>
                <AppIcon name="close" size={14} color={colors.onSurfaceVariant} />
              </Pressable>
            ) : null}
          </ScrollView>
        ) : null}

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
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          stickySectionHeadersEnabled={false}
          refreshing={isRefreshing}
          onRefresh={handleRefresh}
          contentContainerStyle={{
            paddingHorizontal: spacing.lg,
            paddingBottom: spacing.section,
          }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
          renderSectionHeader={({ section }) =>
            section.title ? (
              <View style={styles.sectionHeaderRow}>
                <Text
                  style={[
                    typography.labelLg,
                    {
                      color:
                        section.tone === 'error'
                          ? colors.error
                          : section.tone === 'primary'
                            ? colors.primary
                            : colors.onSurfaceVariant,
                    },
                  ]}
                >
                  {section.title}
                </Text>
                <Text
                  style={[
                    typography.labelSm,
                    { color: colors.onSurfaceVariant },
                  ]}
                >
                  {section.data.length}
                </Text>
              </View>
            ) : (
              <View style={{ height: spacing.xs }} />
            )
          }
          ListHeaderComponent={
            financialSummary ? (
              <Card tone="low" style={{ gap: spacing.xs, marginBottom: spacing.md }}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        typography.labelSm,
                        { color: colors.onSurfaceVariant },
                      ]}
                    >
                      Est. monthly
                    </Text>
                    <Text
                      style={[
                        typography.titleLg,
                        { color: colors.onSurface, marginTop: 2 },
                      ]}
                    >
                      {financialSummary.estimatedMonthlyByCurrency.length > 0
                        ? financialSummary.estimatedMonthlyByCurrency
                            .map((item) => item.formatted)
                            .join(' + ')
                        : 'Variable'}
                    </Text>
                  </View>
                  <View style={{ flex: 1, alignItems: 'flex-end' }}>
                    <Text
                      style={[
                        typography.labelSm,
                        { color: colors.onSurfaceVariant },
                      ]}
                    >
                      Paid this month
                    </Text>
                    <Text
                      style={[
                        typography.titleLg,
                        { color: colors.success, marginTop: 2 },
                      ]}
                    >
                      {financialSummary.paidThisMonthByCurrency.length > 0
                        ? financialSummary.paidThisMonthByCurrency
                            .map((item) => item.formatted)
                            .join(' + ')
                        : `${financialSummary.paidThisMonthCount} paid`}
                    </Text>
                  </View>
                </View>
                <Text
                  style={[typography.bodySm, { color: colors.onSurfaceVariant }]}
                >
                  {financialSummary.dueThisMonthCount} due this month ·{' '}
                  {financialSummary.paidThisMonthCount} paid ·{' '}
                  {financialSummary.activeCount} active
                </Text>
              </Card>
            ) : null
          }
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
                currencyCode={currencyCode}
                isOverdue={isOverdue}
                isAcknowledged={meta.isAcknowledged}
                isSnoozed={meta.isSnoozed}
                snoozedUntilUtc={meta.snoozedUntilUtc}
                onPress={() => router.push(`/reminders/${item.id}`)}
                onLongPress={() => setQuickActionTarget(item)}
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
                  : hasAnyFilterOrSearch
                    ? 'Try clearing your search or active filters.'
                    : 'Create your first reminder and it will appear right here.'
              }
              actionLabel={
                hasAnyFilterOrSearch
                  ? 'Clear filters'
                  : stateFilter === 'all'
                    ? 'Create reminder'
                    : undefined
              }
              onAction={
                hasAnyFilterOrSearch
                  ? handleClearAllFilters
                  : stateFilter === 'all'
                    ? () => router.push('/reminders/new')
                    : undefined
              }
            />
          }
        />
      )}

      <RemindersFilterModal
        visible={showFiltersModal}
        typeFilter={typeFilter}
        categoryId={categoryId}
        sortBy={sortBy}
        categories={categories}
        onChangeType={setTypeFilter}
        onChangeCategory={setCategoryId}
        onChangeSort={setSortBy}
        onReset={() => {
          setTypeFilter(null);
          setCategoryId(null);
          setSortBy('soonest');
        }}
        onClose={() => setShowFiltersModal(false)}
      />

      <ReminderQuickActionsModal
        visible={Boolean(quickActionTarget)}
        reminder={quickActionTarget}
        isBusy={isMutating}
        onClose={() => setQuickActionTarget(null)}
        onArchive={handleArchiveReminder}
        onUnarchive={handleUnarchiveReminder}
        onDelete={handleDeleteReminder}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    gap: 8,
    height: 44,
  },
  categoryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    height: 44,
  },
  activePillsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  activeFilterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 8,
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
