import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ReminderCard } from '../../components/ReminderCard';
import { ReminderQuickActionsModal } from '../../components/ReminderQuickActionsModal';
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
import { REMINDER_STATUSES } from '../../domain/reminders/constants';
import { OCCURRENCE_STATUSES } from '../../domain/reminders/occurrenceState';
import {
  getReminderTypeInfo,
  REMINDER_TYPE_OPTIONS,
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
  const [showTypeFilter, setShowTypeFilter] = useState(false);
  const [categoryId, setCategoryId] = useState(null);
  const [showCategoryFilter, setShowCategoryFilter] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [reminders, setReminders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [statusMap, setStatusMap] = useState({});
  const [monthlyOccurrences, setMonthlyOccurrences] = useState([]);
  const [currencyCode, setCurrencyCode] = useState(DEFAULT_CURRENCY_CODE);
  const [quickActionTarget, setQuickActionTarget] = useState(null);
  const [isMutating, setIsMutating] = useState(false);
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
        const hay = `${r.title} ${r.description ?? ''} ${r.categoryName ?? ''} ${meta.provider ?? ''} ${meta.personName ?? ''} ${meta.assetName ?? ''}`.toLowerCase();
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
  }, [reminders, stateFilter, categoryId, typeFilter, searchQuery, statusMap, now]);

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) ?? null,
    [categories, categoryId]
  );

  const selectedTypeInfo = useMemo(
    () => (typeFilter ? getReminderTypeInfo(typeFilter) : null),
    [typeFilter]
  );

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

      <View style={{ paddingHorizontal: spacing.lg, gap: spacing.sm, marginBottom: spacing.md }}>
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
              placeholder="Search reminders"
              placeholderTextColor={colors.onSurfaceVariant}
              style={[
                typography.bodyMd,
                styles.searchInput,
                { color: colors.onSurface },
              ]}
            />
          </View>

          <Pressable
            onPress={() => {
              setShowTypeFilter((v) => !v);
              setShowCategoryFilter(false);
            }}
            accessibilityRole="button"
            accessibilityLabel="Filter by reminder type"
            style={({ pressed }) => [
              styles.categoryBtn,
              {
                backgroundColor: selectedTypeInfo
                  ? colors.primaryContainer
                  : colors.surfaceContainerLow,
                borderColor: selectedTypeInfo
                  ? 'transparent'
                  : colors.outlineVariant,
                borderRadius: radii.pill,
                paddingHorizontal: spacing.sm,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <AppIcon
              name={selectedTypeInfo ? selectedTypeInfo.icon : 'auto_awesome'}
              size={15}
              color={
                selectedTypeInfo
                  ? colors.onPrimaryContainer
                  : colors.onSurfaceVariant
              }
            />
            <Text
              style={[
                typography.labelMd,
                {
                  color: selectedTypeInfo
                    ? colors.onPrimaryContainer
                    : colors.onSurfaceVariant,
                  maxWidth: 74,
                },
              ]}
              numberOfLines={1}
            >
              {selectedTypeInfo ? selectedTypeInfo.shortLabel : 'Type'}
            </Text>
            {selectedTypeInfo ? (
              <Pressable
                onPress={(e) => {
                  e.stopPropagation?.();
                  setTypeFilter(null);
                }}
                hitSlop={8}
                accessibilityLabel="Clear type filter"
              >
                <AppIcon
                  name="close"
                  size={15}
                  color={colors.onPrimaryContainer}
                />
              </Pressable>
            ) : null}
          </Pressable>

          {categories.length > 0 ? (
            <Pressable
              onPress={() => {
                setShowCategoryFilter((v) => !v);
                setShowTypeFilter(false);
              }}
              accessibilityRole="button"
              accessibilityLabel="Filter by category"
              style={({ pressed }) => [
                styles.categoryBtn,
                {
                  backgroundColor: selectedCategory
                    ? colors.secondaryContainer
                    : colors.surfaceContainerLow,
                  borderColor: selectedCategory
                    ? 'transparent'
                    : colors.outlineVariant,
                  borderRadius: radii.pill,
                  paddingHorizontal: spacing.md,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <AppIcon
                name="label"
                size={16}
                color={
                  selectedCategory
                    ? colors.onSecondaryContainer
                    : colors.onSurfaceVariant
                }
              />
              <Text
                style={[
                  typography.labelMd,
                  {
                    color: selectedCategory
                      ? colors.onSecondaryContainer
                      : colors.onSurfaceVariant,
                    maxWidth: 88,
                  },
                ]}
                numberOfLines={1}
              >
                {selectedCategory ? selectedCategory.name : 'Category'}
              </Text>
              {selectedCategory ? (
                <Pressable
                  onPress={(e) => {
                    e.stopPropagation?.();
                    setCategoryId(null);
                  }}
                  hitSlop={8}
                  accessibilityLabel="Clear category filter"
                >
                  <AppIcon
                    name="close"
                    size={16}
                    color={colors.onSecondaryContainer}
                  />
                </Pressable>
              ) : (
                <View
                  style={{
                    transform: [{ rotate: showCategoryFilter ? '90deg' : '0deg' }],
                  }}
                >
                  <AppIcon
                    name="chevron_right"
                    size={16}
                    color={colors.onSurfaceVariant}
                  />
                </View>
              )}
            </Pressable>
          ) : null}
        </View>

        {showTypeFilter ? (
          <View
            style={[
              styles.categoryTray,
              {
                backgroundColor: colors.surfaceContainerLow,
                borderColor: colors.outlineVariant,
                borderRadius: radii.lg,
                padding: spacing.sm,
              },
            ]}
          >
            <Chip
              label="All types"
              selected={typeFilter === null}
              onPress={() => {
                setTypeFilter(null);
                setShowTypeFilter(false);
              }}
            />
            {REMINDER_TYPE_OPTIONS.map((opt) => (
              <Chip
                key={opt.value}
                label={opt.shortLabel}
                icon={opt.icon}
                selected={typeFilter === opt.value}
                onPress={() => {
                  setTypeFilter((prev) => (prev === opt.value ? null : opt.value));
                  setShowTypeFilter(false);
                }}
              />
            ))}
          </View>
        ) : null}

        {showCategoryFilter && categories.length > 0 ? (
          <View
            style={[
              styles.categoryTray,
              {
                backgroundColor: colors.surfaceContainerLow,
                borderColor: colors.outlineVariant,
                borderRadius: radii.lg,
                padding: spacing.sm,
              },
            ]}
          >
            <Chip
              label="All categories"
              tone="secondary"
              selected={categoryId === null}
              onPress={() => {
                setCategoryId(null);
                setShowCategoryFilter(false);
              }}
            />
            {categories.map((cat) => (
              <Chip
                key={cat.id}
                label={cat.name}
                tone="secondary"
                selected={categoryId === cat.id}
                onPress={() => {
                  setCategoryId((prev) => (prev === cat.id ? null : cat.id));
                  setShowCategoryFilter(false);
                }}
              />
            ))}
          </View>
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
        <FlatList
          data={filteredReminders}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{
            paddingHorizontal: spacing.lg,
            paddingBottom: spacing.section,
            gap: spacing.md,
          }}
          ListHeaderComponent={
            financialSummary ? (
              <Card tone="low" style={{ gap: spacing.xs }}>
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
                  : searchQuery || categoryId || stateFilter !== 'all'
                    ? 'Try clearing your search or filter chips.'
                    : 'Create your first reminder and it will appear right here.'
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
    gap: 5,
    borderWidth: 1,
    height: 44,
  },
  categoryTray: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    borderWidth: 1,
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
