import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { CompleteBillModal } from '../../components/CompleteBillModal';
import { ReminderCard } from '../../components/ReminderCard';
import { ReminderQuickActionsModal } from '../../components/ReminderQuickActionsModal';
import { SnoozeSheet } from '../../components/SnoozeSheet';
import { TourTarget } from '../../components/TourTarget';
import {
  Button,
  EmptyState,
  IconButton,
  SectionHeader,
} from '../../components/ui';
import { getDatabase } from '../../database/client';
import { DEFAULT_CURRENCY_CODE } from '../../domain/currency';
import { buildDashboardSections } from '../../domain/dashboard/buckets';
import { isFinancialReminder } from '../../domain/dashboard/spending';
import { isUpcomingActiveSnooze } from '../../domain/notifications/snooze';
import { OCCURRENCE_STATUSES } from '../../domain/reminders/occurrenceState';
import {
  acknowledgeReminder,
  completeReminder,
  snoozeReminder,
} from '../../features/notifications/actions';
import {
  archiveReminder,
  deleteReminder,
  unarchiveReminder,
} from '../../features/reminders/useCases';
import { getLatestOccurrenceForReminder } from '../../repositories/occurrenceRepository';
import { listReminders } from '../../repositories/reminderRepository';
import { getLatestActiveSnooze } from '../../repositories/snoozeRepository';
import { listTasks } from '../../repositories/taskRepository';
import { getLocalProfile } from '../../features/profile/localProfile';
import { getGlobalCurrencyPreference } from '../../features/settings/currency';
import { useTour } from '../../features/onboarding/TourProvider';
import { hasCompletedWalkthrough } from '../../features/onboarding/walkthroughState';
import { getDefaultSnoozeMinutesPreference, useTheme } from '../../theme';
import { formatHeaderDate, getTimeOfDayGreeting } from '../../utils/datetime';

function KpiCard({ label, count, tone, onPress }) {
  const { colors, typography, radii, spacing } = useTheme();
  const palettes = {
    error: {
      bg: colors.errorContainer,
      label: colors.onErrorContainer,
      value: colors.onErrorContainer,
      border: 'transparent',
    },
    primary: {
      bg: colors.primaryContainer,
      label: colors.onPrimaryContainer,
      value: colors.onPrimaryContainer,
      border: 'transparent',
    },
    neutral: {
      bg: colors.surfaceContainerLow,
      label: colors.onSurfaceVariant,
      value: colors.onSurface,
      border: colors.outlineVariant,
    },
  };
  const p = palettes[tone] ?? palettes.neutral;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.kpiCard,
        {
          backgroundColor: p.bg,
          borderColor: p.border,
          borderWidth: p.border === 'transparent' ? 0 : 1,
          borderRadius: radii.lg,
          padding: spacing.md,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <Text style={[typography.labelMd, { color: p.label }]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[typography.displayLg, { color: p.value, marginTop: 4 }]}>
        {count}
      </Text>
    </Pressable>
  );
}

export default function DashboardScreen() {
  const { colors, typography, spacing } = useTheme();
  const tour = useTour();
  const [reminders, setReminders] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [statusMap, setStatusMap] = useState({});
  const [profile, setProfile] = useState(null);
  const [defaultSnoozeMinutes, setDefaultSnoozeMinutes] = useState(15);
  const [snoozeTarget, setSnoozeTarget] = useState(null);
  const [quickActionTarget, setQuickActionTarget] = useState(null);
  const [payTarget, setPayTarget] = useState(null);
  const [currencyCode, setCurrencyCode] = useState(DEFAULT_CURRENCY_CODE);
  const [isMutating, setIsMutating] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDashboard = useCallback(async () => {
    setError(null);
    setIsLoading(true);
    try {
      const db = getDatabase();
      const [
        reminderRows,
        taskRows,
        defaultSnooze,
        localProfile,
        savedCurrency,
      ] = await Promise.all([
        listReminders(db, { status: null }),
        listTasks(db, { status: null }),
        getDefaultSnoozeMinutesPreference(db),
        getLocalProfile(db),
        getGlobalCurrencyPreference(db),
      ]);

      const now = new Date();
      const activeReminders = reminderRows.filter((r) => r.status === 'active');
      const entries = await Promise.all(
        activeReminders.map(async (r) => {
          const [occ, snooze] = await Promise.all([
            getLatestOccurrenceForReminder(db, r.id),
            getLatestActiveSnooze(db, r.id),
          ]);
          const hasUpcomingSnooze = isUpcomingActiveSnooze(snooze, now);
          return [
            r.id,
            {
              isAcknowledged:
                occ?.status === OCCURRENCE_STATUSES.ACKNOWLEDGED,
              isSnoozed: hasUpcomingSnooze,
              snoozedUntilUtc: hasUpcomingSnooze ? snooze.snoozedUntilUtc : null,
            },
          ];
        })
      );

      setReminders(reminderRows);
      setTasks(taskRows);
      setStatusMap(Object.fromEntries(entries));
      setProfile(localProfile);
      setDefaultSnoozeMinutes(defaultSnooze);
      setCurrencyCode(savedCurrency);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard])
  );

  useEffect(() => {
    let active = true;
    hasCompletedWalkthrough(getDatabase())
      .then((completed) => {
        if (active && !completed) {
          tour?.startTour({ mode: 'onboarding', startRoute: '/(tabs)' });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [tour?.startTour]);

  const sections = useMemo(
    () => buildDashboardSections({ reminders, tasks }),
    [reminders, tasks]
  );

  const activeAlertReminders = useMemo(() => {
    const allOpen = [
      ...sections.overdue,
      ...sections.today,
      ...sections.upcoming,
    ].filter(
      (item) => item.itemType === 'reminder' && statusMap[item.id]?.isSnoozed
    );

    return allOpen.sort((a, b) => {
      const aMs = statusMap[a.id]?.snoozedUntilUtc
        ? new Date(statusMap[a.id].snoozedUntilUtc).getTime()
        : Number.POSITIVE_INFINITY;
      const bMs = statusMap[b.id]?.snoozedUntilUtc
        ? new Date(statusMap[b.id].snoozedUntilUtc).getTime()
        : Number.POSITIVE_INFINITY;
      return aMs - bMs;
    });
  }, [sections.overdue, sections.today, sections.upcoming, statusMap]);

  const activeAlertIds = useMemo(
    () => new Set(activeAlertReminders.map((item) => item.id)),
    [activeAlertReminders]
  );

  const overdueReminders = useMemo(
    () =>
      sections.overdue.filter(
        (item) => item.itemType === 'reminder' && !activeAlertIds.has(item.id)
      ),
    [sections.overdue, activeAlertIds]
  );
  const todayReminders = useMemo(
    () =>
      sections.today.filter(
        (item) => item.itemType === 'reminder' && !activeAlertIds.has(item.id)
      ),
    [sections.today, activeAlertIds]
  );
  const upcomingReminders = useMemo(
    () =>
      sections.upcoming.filter(
        (item) => item.itemType === 'reminder' && !activeAlertIds.has(item.id)
      ),
    [sections.upcoming, activeAlertIds]
  );
  const completedReminders = useMemo(
    () => sections.recentlyCompleted.filter((item) => item.itemType === 'reminder'),
    [sections.recentlyCompleted]
  );

  const handleAcknowledge = async (reminderId) => {
    try {
      await acknowledgeReminder(getDatabase(), reminderId);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to acknowledge.');
    }
  };

  const handleComplete = async (reminderId) => {
    const target = reminders.find((r) => r.id === reminderId);
    if (target && isFinancialReminder(target)) {
      setPayTarget(target);
      return;
    }
    try {
      await completeReminder(getDatabase(), reminderId);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete.');
    }
  };

  const handleConfirmPayment = async (paymentMetadata) => {
    if (!payTarget) {
      return;
    }
    setIsMutating(true);
    try {
      await completeReminder(getDatabase(), payTarget.id, {
        completionMetadata: paymentMetadata,
      });
      setPayTarget(null);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record payment.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleConfirmSnooze = async ({ preset, customDate }) => {
    if (!snoozeTarget) {
      return;
    }
    try {
      await snoozeReminder(getDatabase(), snoozeTarget.id, {
        preset,
        customDate,
      });
      setSnoozeTarget(null);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to snooze.');
    }
  };

  const handleArchiveReminder = async (reminder) => {
    setIsMutating(true);
    try {
      await archiveReminder(getDatabase(), reminder.id);
      setQuickActionTarget(null);
      await loadDashboard();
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
      await loadDashboard();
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
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete reminder.');
    } finally {
      setIsMutating(false);
    }
  };

  const timeGreeting = getTimeOfDayGreeting(new Date());
  const rawFirstName = String(profile?.displayName ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)[0] ?? '';
  const displayFirstName =
    rawFirstName.length > 14
      ? `${rawFirstName.slice(0, 13)}…`
      : rawFirstName;
  const greetingText = displayFirstName
    ? `${timeGreeting}, ${displayFirstName}`
    : timeGreeting;
  const greetingFontStyle =
    greetingText.length > 22
      ? { fontSize: 19, lineHeight: 24 }
      : greetingText.length > 16
        ? { fontSize: 22, lineHeight: 28 }
        : { fontSize: 26, lineHeight: 32 };

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.md,
          paddingBottom: spacing.section,
          gap: spacing.lg,
        }}
      >
        <View style={styles.greetingRow}>
          <TourTarget id="dashboard-greeting" style={{ flex: 1 }}>
            <Pressable
              onPress={() => router.push('/profile')}
              style={{ flex: 1 }}
              accessibilityRole="button"
              accessibilityLabel="Edit profile"
            >
              <Text style={typography.labelMd}>{formatHeaderDate()}</Text>
              <Text
                style={[
                  typography.displayLg,
                  greetingFontStyle,
                  { marginTop: 2 },
                ]}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {greetingText}
              </Text>
            </Pressable>
          </TourTarget>
          <IconButton
            icon="history"
            onPress={() => router.push('/notifications/history')}
            accessibilityLabel="Notification history"
            size={40}
          />
        </View>

        <TourTarget id="dashboard-kpi">
          <View style={styles.kpiRow}>
            <KpiCard
              label="Overdue"
              count={overdueReminders.length}
              tone="error"
              onPress={() =>
                router.push({
                  pathname: '/(tabs)/reminders',
                  params: { filter: 'overdue' },
                })
              }
            />
            <KpiCard
              label="Due today"
              count={todayReminders.length}
              tone="primary"
              onPress={() =>
                router.push({
                  pathname: '/(tabs)/reminders',
                  params: { filter: 'today' },
                })
              }
            />
            <KpiCard
              label="Upcoming"
              count={upcomingReminders.length}
              tone="neutral"
              onPress={() => router.push('/(tabs)/calendar')}
            />
          </View>
        </TourTarget>

        <TourTarget id="dashboard-quick-add">
          <Button
            label="Quick add reminder"
            icon="add_alert"
            variant="primary"
            size="lg"
            fullWidth
            onPress={() => router.push('/reminders/new')}
          />
        </TourTarget>

        {error ? (
          <View
            style={[
              styles.errorBanner,
              {
                backgroundColor: colors.errorContainer,
                borderRadius: 12,
                padding: spacing.md,
              },
            ]}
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
          <>
            {activeAlertReminders.length > 0 ? (
              <View>
                <SectionHeader
                  title="Active reminders"
                  icon="notifications_active"
                  iconColor={colors.primary}
                  titleColor={colors.primary}
                  rightText="View all"
                  onRightPress={() =>
                    router.push({
                      pathname: '/(tabs)/reminders',
                      params: { filter: 'active_alerts' },
                    })
                  }
                />
                <View style={styles.cardList}>
                  {activeAlertReminders.map((item) => {
                    const meta = statusMap[item.id] ?? {};
                    const isOverdue = Boolean(
                      item.dueAtUtc &&
                        new Date(item.dueAtUtc).getTime() < Date.now()
                    );
                    return (
                      <ReminderCard
                        key={item.id}
                        reminder={item}
                        currencyCode={currencyCode}
                        isOverdue={isOverdue}
                        isAcknowledged={meta.isAcknowledged}
                        isSnoozed={meta.isSnoozed}
                        snoozedUntilUtc={meta.snoozedUntilUtc}
                        showActions
                        onPress={() => router.push(`/reminders/${item.id}`)}
                        onLongPress={() => setQuickActionTarget(item)}
                        onAcknowledge={() => handleAcknowledge(item.id)}
                        onSnooze={() => setSnoozeTarget(item)}
                        onComplete={() => handleComplete(item.id)}
                      />
                    );
                  })}
                </View>
              </View>
            ) : null}

            {overdueReminders.length > 0 ? (
              <View>
                <SectionHeader
                  title="Overdue"
                  icon="warning"
                  iconColor={colors.error}
                  titleColor={colors.error}
                  rightText={`${overdueReminders.length} active`}
                />
                <View style={styles.cardList}>
                  {overdueReminders.map((item) => {
                    const meta = statusMap[item.id] ?? {};
                    return (
                      <ReminderCard
                        key={item.id}
                        reminder={item}
                        currencyCode={currencyCode}
                        isOverdue
                        isAcknowledged={meta.isAcknowledged}
                        isSnoozed={meta.isSnoozed}
                        snoozedUntilUtc={meta.snoozedUntilUtc}
                        showActions
                        onPress={() => router.push(`/reminders/${item.id}`)}
                        onLongPress={() => setQuickActionTarget(item)}
                        onAcknowledge={() => handleAcknowledge(item.id)}
                        onSnooze={() => setSnoozeTarget(item)}
                        onComplete={() => handleComplete(item.id)}
                      />
                    );
                  })}
                </View>
              </View>
            ) : null}

            <View>
              <SectionHeader
                title="Due today"
                rightText="View all"
                onRightPress={() => router.push('/(tabs)/reminders')}
              />
              {todayReminders.length === 0 ? (
                <EmptyState
                  icon="check_circle"
                  title="All caught up for today"
                  body="Nothing else due today. Add a reminder anytime."
                />
              ) : (
                <View style={styles.cardList}>
                  {todayReminders.map((item) => {
                    const meta = statusMap[item.id] ?? {};
                    return (
                      <ReminderCard
                        key={item.id}
                        reminder={item}
                        currencyCode={currencyCode}
                        isAcknowledged={meta.isAcknowledged}
                        isSnoozed={meta.isSnoozed}
                        showActions={!meta.isAcknowledged}
                        subtitleNote={
                          meta.isAcknowledged
                            ? 'Marked seen · Repeating alerts paused until next occurrence'
                            : null
                        }
                        onPress={() => router.push(`/reminders/${item.id}`)}
                        onLongPress={() => setQuickActionTarget(item)}
                        onAcknowledge={() => handleAcknowledge(item.id)}
                        onSnooze={() => setSnoozeTarget(item)}
                        onComplete={() => handleComplete(item.id)}
                      />
                    );
                  })}
                </View>
              )}
            </View>

            {upcomingReminders.length > 0 || completedReminders.length > 0 ? (
              <View>
                <SectionHeader
                  title="Upcoming & completed"
                  rightText="Calendar"
                  onRightPress={() => router.push('/(tabs)/calendar')}
                />
                <View style={styles.cardList}>
                  {upcomingReminders.slice(0, 3).map((item) => (
                    <ReminderCard
                      key={item.id}
                      reminder={item}
                      currencyCode={currencyCode}
                      onPress={() => router.push(`/reminders/${item.id}`)}
                      onLongPress={() => setQuickActionTarget(item)}
                    />
                  ))}
                  {completedReminders.slice(0, 3).map((item) => (
                    <ReminderCard
                      key={item.id}
                      reminder={item}
                      currencyCode={currencyCode}
                      onPress={() => router.push(`/reminders/${item.id}`)}
                      onLongPress={() => setQuickActionTarget(item)}
                    />
                  ))}
                </View>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      <SnoozeSheet
        visible={Boolean(snoozeTarget)}
        reminderTitle={snoozeTarget?.title ?? ''}
        defaultMinutes={defaultSnoozeMinutes}
        onClose={() => setSnoozeTarget(null)}
        onConfirm={handleConfirmSnooze}
      />

      <CompleteBillModal
        visible={Boolean(payTarget)}
        reminder={payTarget}
        currencyCode={currencyCode}
        isSubmitting={isMutating}
        onConfirm={handleConfirmPayment}
        onClose={() => setPayTarget(null)}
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
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  greetingLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
  },
  kpiCard: {
    flex: 1,
  },
  cardList: {
    gap: 12,
  },
  centered: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  errorBanner: {},
});
