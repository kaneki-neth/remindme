import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CompleteBillModal } from '../../../components/CompleteBillModal';
import { SnoozeSheet } from '../../../components/SnoozeSheet';
import {
  AppIcon,
  Badge,
  Button,
  Card,
  Chip,
  ScreenHeader,
} from '../../../components/ui';
import { getDatabase } from '../../../database/client';
import {
  DEFAULT_CURRENCY_CODE,
  formatCurrencyAmount,
} from '../../../domain/currency';
import { isFinancialReminder } from '../../../domain/dashboard/spending';
import { formatRepeatSummary } from '../../../domain/notifications/repeatPlanner';
import {
  isUpcomingActiveSnooze,
  SNOOZE_PRESETS,
} from '../../../domain/notifications/snooze';
import { formatRecurrenceSummary } from '../../../domain/recurrence/calculator';
import {
  PRIORITY_LABELS,
  REMINDER_PRIORITIES,
  REMINDER_STATUSES,
  STATUS_LABELS,
} from '../../../domain/reminders/constants';
import { OCCURRENCE_STATUSES } from '../../../domain/reminders/occurrenceState';
import {
  formatAdvanceNoticeLabel,
  getReminderTypeDetailRows,
  getReminderTypeInfo,
  REMINDER_TYPES,
} from '../../../domain/reminders/types';
import {
  acknowledgeReminder,
  completeReminder,
  snoozeReminder,
} from '../../../features/notifications/actions';
import { reconcileReminderNotifications } from '../../../features/notifications/reconciler';
import {
  archiveReminder,
  deleteReminder,
  unarchiveReminder,
} from '../../../features/reminders/useCases';
import { getGlobalCurrencyPreference } from '../../../features/settings/currency';
import { listEventsForReminder } from '../../../repositories/notificationEventRepository';
import {
  getLatestOccurrenceForReminder,
  listOccurrencesForReminder,
} from '../../../repositories/occurrenceRepository';
import { getRecurrenceRuleForReminder } from '../../../repositories/recurrenceRuleRepository';
import { getReminderById } from '../../../repositories/reminderRepository';
import {
  getPrimaryScheduleForReminder,
  SCHEDULING_STATUSES,
} from '../../../repositories/scheduleRepository';
import { getLatestActiveSnooze } from '../../../repositories/snoozeRepository';
import { getDefaultSnoozeMinutesPreference, useTheme } from '../../../theme';
import {
  formatDueDateTime,
  formatEventTimestamp,
  isSameLocalDay,
} from '../../../utils/datetime';

const INLINE_SNOOZE_CHIPS = [
  { key: SNOOZE_PRESETS.FIVE_MINUTES, label: '5m' },
  { key: SNOOZE_PRESETS.TEN_MINUTES, label: '10m' },
  { key: SNOOZE_PRESETS.FIFTEEN_MINUTES, label: '15m' },
  { key: SNOOZE_PRESETS.THIRTY_MINUTES, label: '30m' },
  { key: SNOOZE_PRESETS.ONE_HOUR, label: '1h' },
  { key: 'custom', label: 'Custom' },
];

const EVENT_LABELS = {
  scheduled: 'Notification scheduled',
  scheduling_failed: 'Scheduling failed',
  acknowledged: 'Reminder acknowledged',
  snoozed: 'Remind again scheduled',
  cancelled: 'Notification cancelled',
  action_received: 'Action received',
  planned: 'Alert planned',
};

export default function ReminderDetailScreen() {
  const { id } = useLocalSearchParams();
  const reminderId = Array.isArray(id) ? id[0] : id;
  const { colors, typography, radii, spacing } = useTheme();

  const [reminder, setReminder] = useState(null);
  const [schedule, setSchedule] = useState(null);
  const [recurrenceRule, setRecurrenceRule] = useState(null);
  const [occurrence, setOccurrence] = useState(null);
  const [events, setEvents] = useState([]);
  const [occurrenceHistory, setOccurrenceHistory] = useState([]);
  const [activeSnooze, setActiveSnooze] = useState(null);
  const [defaultSnoozeMinutes, setDefaultSnoozeMinutes] = useState(15);
  const [currencyCode, setCurrencyCode] = useState(DEFAULT_CURRENCY_CODE);
  const [snoozePreset, setSnoozePreset] = useState(null);
  const [showSnoozeSheet, setShowSnoozeSheet] = useState(false);
  const [showPayModal, setShowPayModal] = useState(false);
  const [isCompletingPayment, setIsCompletingPayment] = useState(false);
  const [actionMessage, setActionMessage] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadReminder = useCallback(async () => {
    if (!reminderId) {
      setError('Invalid reminder ID.');
      setIsLoading(false);
      return;
    }

    setError(null);
    setIsLoading(true);
    try {
      const db = getDatabase();
      const [
        record,
        primarySchedule,
        rule,
        latestOccurrence,
        history,
        recentEvents,
        snooze,
        defaultSnooze,
        savedCurrency,
      ] = await Promise.all([
        getReminderById(db, reminderId),
        getPrimaryScheduleForReminder(db, reminderId),
        getRecurrenceRuleForReminder(db, reminderId),
        getLatestOccurrenceForReminder(db, reminderId),
        listOccurrencesForReminder(db, reminderId, { limit: 12 }),
        listEventsForReminder(db, reminderId, { limit: 6 }),
        getLatestActiveSnooze(db, reminderId),
        getDefaultSnoozeMinutesPreference(db),
        getGlobalCurrencyPreference(db),
      ]);
      setReminder(record);
      setSchedule(primarySchedule);
      setRecurrenceRule(rule);
      setOccurrence(latestOccurrence);
      setOccurrenceHistory(history);
      setEvents(recentEvents);
      setActiveSnooze(isUpcomingActiveSnooze(snooze) ? snooze : null);
      setDefaultSnoozeMinutes(defaultSnooze);
      setCurrencyCode(savedCurrency);
      if (!record) {
        setError('Reminder not found.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reminder.');
    } finally {
      setIsLoading(false);
    }
  }, [reminderId]);

  useFocusEffect(
    useCallback(() => {
      loadReminder();
    }, [loadReminder])
  );

  const handleAcknowledge = async () => {
    if (!reminder) return;
    setActionMessage(null);
    try {
      await acknowledgeReminder(getDatabase(), reminder.id);
      setActionMessage('Marked acknowledged. Reminder remains open.');
      await loadReminder();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to acknowledge.');
    }
  };

  const handleComplete = async () => {
    if (!reminder) return;
    if (isFinancialReminder(reminder)) {
      setShowPayModal(true);
      return;
    }
    setActionMessage(null);
    try {
      await completeReminder(getDatabase(), reminder.id);
      setActionMessage(
        recurrenceRule
          ? 'Completed! Advanced to next scheduled occurrence.'
          : 'Reminder marked complete.'
      );
      await loadReminder();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete.');
    }
  };

  const handleConfirmPayment = async (paymentMetadata) => {
    if (!reminder) return;
    setIsCompletingPayment(true);
    setActionMessage(null);
    try {
      await completeReminder(getDatabase(), reminder.id, {
        completionMetadata: paymentMetadata,
      });
      setShowPayModal(false);
      const paidLabel =
        paymentMetadata?.actualAmount !== null &&
        paymentMetadata?.actualAmount !== undefined
          ? ` (${formatCurrencyAmount(paymentMetadata.actualAmount, paymentMetadata.currency)})`
          : '';
      setActionMessage(
        recurrenceRule
          ? `Marked paid${paidLabel}! Advanced to next billing cycle.`
          : `Marked paid${paidLabel}!`
      );
      await loadReminder();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record payment.');
    } finally {
      setIsCompletingPayment(false);
    }
  };

  const handleConfirmSnooze = async ({ preset, customDate }) => {
    if (!reminder) return;
    setActionMessage(null);
    try {
      await snoozeReminder(getDatabase(), reminder.id, { preset, customDate });
      setShowSnoozeSheet(false);
      setActionMessage('Remind again scheduled from now. Base schedule unchanged.');
      await loadReminder();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to snooze.');
    }
  };

  const handleRetrySchedule = async () => {
    if (!reminder) return;
    try {
      await reconcileReminderNotifications(getDatabase(), reminder.id);
      setActionMessage('Notification schedule reconciled.');
      await loadReminder();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reconcile.');
    }
  };

  const handleArchiveToggle = async () => {
    if (!reminder) return;
    try {
      const db = getDatabase();
      if (reminder.status === REMINDER_STATUSES.ARCHIVED) {
        await unarchiveReminder(db, reminder.id);
      } else {
        await archiveReminder(db, reminder.id);
      }
      await loadReminder();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update status.');
    }
  };

  const handleDelete = () => {
    if (!reminder) return;
    Alert.alert(
      'Delete reminder?',
      'This removes the reminder and cancels any pending local notifications.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteReminder(getDatabase(), reminder.id);
              router.back();
            } catch (err) {
              setError(
                err instanceof Error ? err.message : 'Unable to delete reminder.'
              );
            }
          },
        },
      ]
    );
  };

  const isActive = reminder?.status === REMINDER_STATUSES.ACTIVE;
  const isOverdue = Boolean(
    isActive &&
      reminder?.dueAtUtc &&
      new Date(reminder.dueAtUtc).getTime() < Date.now()
  );
  const isToday = Boolean(
    reminder?.dueAtUtc && isSameLocalDay(reminder.dueAtUtc, new Date())
  );
  const isAcknowledged =
    occurrence?.status === OCCURRENCE_STATUSES.ACKNOWLEDGED;

  const statusTone = isOverdue
    ? 'error'
    : reminder?.status === REMINDER_STATUSES.COMPLETED
      ? 'success'
      : isToday
        ? 'warning'
        : 'neutral';
  const statusLabel = isOverdue
    ? 'Overdue'
    : isToday && isActive
      ? 'Due today'
      : STATUS_LABELS[reminder?.status] ?? reminder?.status ?? '';

  const priorityTone =
    reminder?.priority === REMINDER_PRIORITIES.URGENT
      ? 'error'
      : reminder?.priority === REMINDER_PRIORITIES.HIGH
        ? 'primary'
        : 'neutral';

  const activityItems = [
    ...events.map((e) => ({
      id: `evt-${e.id}`,
      label: EVENT_LABELS[e.eventType] ?? e.eventType,
      time: e.occurredAtUtc,
    })),
    ...occurrenceHistory
      .filter((o) => o.completedAtUtc)
      .map((o) => ({
        id: `occ-${o.id}`,
        label: 'Occurrence completed',
        time: o.completedAtUtc,
      })),
  ]
    .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
    .slice(0, 6);

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
      edges={['top', 'bottom']}
    >
      <ScreenHeader
        title="Reminder details"
        leftIcon="arrow_back"
        onLeftPress={() => router.back()}
        bordered
        rightElement={
          reminder ? (
            <Button
              label="Edit"
              icon="edit"
              variant="outlined"
              size="sm"
              onPress={() => router.push(`/reminders/${reminder.id}/edit`)}
            />
          ) : null
        }
      />

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : !reminder ? (
        <View style={styles.centered}>
          <Text style={[typography.bodyMd, { color: colors.error }]}>
            {error ?? 'Reminder not found.'}
          </Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{
            padding: spacing.lg,
            gap: spacing.md,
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

          {actionMessage ? (
            <Card tone="success" bordered={false}>
              <Text
                style={[
                  typography.bodySm,
                  { color: colors.onSuccessContainer },
                ]}
              >
                {actionMessage}
              </Text>
            </Card>
          ) : null}

          {schedule?.schedulingStatus === SCHEDULING_STATUSES.FAILED ? (
            <Card tone="error" style={{ gap: spacing.sm }}>
              <Text
                style={[typography.titleMd, { color: colors.onErrorContainer }]}
              >
                Notification needs attention
              </Text>
              <Text
                style={[typography.bodySm, { color: colors.onErrorContainer }]}
              >
                {schedule.lastError ??
                  'Unable to schedule device notification. Check notification permissions.'}
              </Text>
              <Button
                label="Retry scheduling"
                variant="primary"
                size="sm"
                onPress={handleRetrySchedule}
                style={{ alignSelf: 'flex-start' }}
              />
            </Card>
          ) : null}

          <Card tone="low" style={{ gap: spacing.sm }}>
            <View style={styles.pillRow}>
              <Badge label={statusLabel} tone={statusTone} />
              {reminder.reminderType &&
              reminder.reminderType !== REMINDER_TYPES.GENERAL ? (
                <Badge
                  label={getReminderTypeInfo(reminder.reminderType).label}
                  tone="primary"
                />
              ) : null}
              {reminder.categoryName ? (
                <Badge label={reminder.categoryName} tone="secondary" />
              ) : null}
              <Badge
                label={`${PRIORITY_LABELS[reminder.priority] ?? reminder.priority} priority`}
                tone={priorityTone}
              />
              {isAcknowledged ? (
                <Badge label="Acknowledged" tone="warning" />
              ) : null}
            </View>

            <Text style={[typography.headlineLg, { marginTop: 2 }]}>
              {reminder.title}
            </Text>

            {reminder.description ? (
              <Text style={typography.bodyMd}>{reminder.description}</Text>
            ) : null}

            <View
              style={[
                styles.divider,
                { backgroundColor: colors.outlineVariant, marginVertical: 4 },
              ]}
            />

            <View style={styles.dueRow}>
              <AppIcon name="calendar" size={18} color={colors.primary} />
              <Text style={[typography.monoSm, { color: colors.onSurface }]}>
                {formatDueDateTime(reminder.dueAtUtc)}
              </Text>
            </View>

            {reminder.advanceNoticeMinutes ? (
              <View style={styles.dueRow}>
                <AppIcon name="alarm" size={18} color={colors.primary} />
                <Text style={[typography.bodySm, { color: colors.onSurface }]}>
                  Advance notice: {formatAdvanceNoticeLabel(reminder.advanceNoticeMinutes)}
                </Text>
              </View>
            ) : null}

            {activeSnooze ? (
              <View style={styles.dueRow}>
                <AppIcon name="snooze" size={18} color={colors.warning} />
                <Text style={[typography.bodySm, { color: colors.warning }]}>
                  Reminding again at {formatDueDateTime(activeSnooze.snoozedUntilUtc)}
                </Text>
              </View>
            ) : null}
          </Card>

          {getReminderTypeDetailRows(reminder, currencyCode).length > 0 ? (
            <Card tone="low" style={{ gap: spacing.sm }}>
              <View style={styles.dueRow}>
                <AppIcon
                  name={getReminderTypeInfo(reminder.reminderType).icon}
                  size={18}
                  color={colors.primary}
                />
                <Text style={typography.titleMd}>
                  {getReminderTypeInfo(reminder.reminderType).label} details
                </Text>
              </View>
              {getReminderTypeDetailRows(reminder, currencyCode).map((row) => (
                <View
                  key={row.label}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <Text style={[typography.bodySm, { color: colors.onSurfaceVariant }]}>
                    {row.label}
                  </Text>
                  <Text
                    style={[
                      typography.labelMd,
                      { color: colors.onSurface, flexShrink: 1, textAlign: 'right' },
                    ]}
                  >
                    {row.value}
                  </Text>
                </View>
              ))}
            </Card>
          ) : null}

          {isActive ? (
            <Card tone="low" style={{ gap: spacing.md }}>
              <View style={styles.bigActionRow}>
                <Pressable
                  onPress={handleAcknowledge}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.bigActionBtn,
                    {
                      backgroundColor: colors.secondaryContainer,
                      borderRadius: radii.lg,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <AppIcon
                    name="visibility"
                    size={22}
                    color={colors.onSecondaryContainer}
                  />
                  <Text
                    style={[
                      typography.titleMd,
                      { color: colors.onSecondaryContainer, marginTop: 4 },
                    ]}
                  >
                    Acknowledge
                  </Text>
                  <Text
                    style={[
                      typography.bodySm,
                      { color: colors.onSecondaryContainer },
                    ]}
                  >
                    Mark seen, keep open
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleComplete}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.bigActionBtn,
                    {
                      backgroundColor: colors.primary,
                      borderRadius: radii.lg,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <AppIcon
                    name="check_circle"
                    size={22}
                    color={colors.onPrimary}
                  />
                  <Text
                    style={[
                      typography.titleMd,
                      { color: colors.onPrimary, marginTop: 4 },
                    ]}
                  >
                    {isFinancialReminder(reminder) ? 'Mark as paid' : 'Complete'}
                  </Text>
                  <Text
                    style={[
                      typography.bodySm,
                      { color: colors.onPrimary, opacity: 0.9 },
                    ]}
                  >
                    {isFinancialReminder(reminder)
                      ? recurrenceRule
                        ? 'Log payment & advance'
                        : 'Log payment'
                      : recurrenceRule
                        ? 'Finish & advance'
                        : 'Mark finished'}
                  </Text>
                </Pressable>
              </View>

              <View
                style={[
                  styles.divider,
                  { backgroundColor: colors.outlineVariant },
                ]}
              />

              <View style={{ gap: spacing.sm }}>
                <Text style={typography.labelMd}>Remind again</Text>
                <View style={styles.snoozeChipRow}>
                  {INLINE_SNOOZE_CHIPS.map((chip) => (
                    <Chip
                      key={chip.key}
                      label={chip.label}
                      selected={chip.key === SNOOZE_PRESETS.FIFTEEN_MINUTES}
                      onPress={() => {
                        setSnoozePreset(chip.key);
                        setShowSnoozeSheet(true);
                      }}
                    />
                  ))}
                </View>
              </View>
            </Card>
          ) : null}

          {isFinancialReminder(reminder) &&
          occurrenceHistory.some((o) => o.completedAtUtc) ? (
            <Card tone="low" style={{ gap: spacing.sm }}>
              <View style={styles.dueRow}>
                <AppIcon name="payments" size={18} color={colors.primary} />
                <Text style={typography.titleMd}>Payment history</Text>
              </View>
              {occurrenceHistory
                .filter((o) => o.completedAtUtc)
                .map((o) => {
                  const meta = o.completionMetadata ?? {};
                  const paidCurrency =
                    meta.currency || reminder.typeMetadata?.currency || currencyCode;
                  const amountText =
                    meta.actualAmount !== null && meta.actualAmount !== undefined
                      ? formatCurrencyAmount(meta.actualAmount, paidCurrency)
                      : reminder.typeMetadata?.amount !== null &&
                          reminder.typeMetadata?.amount !== undefined
                        ? formatCurrencyAmount(
                            reminder.typeMetadata.amount,
                            paidCurrency
                          )
                        : 'Paid';
                  return (
                    <View
                      key={o.id}
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 12,
                        paddingVertical: 4,
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[typography.bodySm, { color: colors.onSurface }]}>
                          {formatEventTimestamp(o.completedAtUtc)}
                        </Text>
                        {meta.note ? (
                          <Text
                            style={[
                              typography.bodySm,
                              { color: colors.onSurfaceVariant, marginTop: 1 },
                            ]}
                            numberOfLines={1}
                          >
                            {meta.note}
                          </Text>
                        ) : null}
                      </View>
                      <Text
                        style={[
                          typography.labelLg,
                          { color: colors.success },
                        ]}
                      >
                        {amountText}
                      </Text>
                    </View>
                  );
                })}
            </Card>
          ) : null}

          <Card
            tone="low"
            onPress={() => router.push(`/reminders/${reminder.id}/edit`)}
            style={styles.summaryNavCard}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={typography.labelMd}>Notification schedule</Text>
              <Text style={typography.titleMd}>
                {schedule
                  ? formatRepeatSummary(schedule) || 'Single alert at due time'
                  : 'No active schedule'}
              </Text>
            </View>
            <AppIcon
              name="chevron_right"
              size={22}
              color={colors.onSurfaceVariant}
            />
          </Card>

          {isFinancialReminder(reminder) &&
          occurrenceHistory.some((o) => o.completedAtUtc) ? (
            <Card tone="low" style={{ gap: spacing.sm }}>
              <View style={styles.dueRow}>
                <AppIcon name="payments" size={18} color={colors.primary} />
                <Text style={typography.titleMd}>Payment history</Text>
              </View>
              {occurrenceHistory
                .filter((o) => o.completedAtUtc)
                .map((o) => {
                  const meta = o.completionMetadata ?? {};
                  const paidCurrency =
                    meta.currency || reminder.typeMetadata?.currency || currencyCode;
                  const amountText =
                    meta.actualAmount !== null && meta.actualAmount !== undefined
                      ? formatCurrencyAmount(meta.actualAmount, paidCurrency)
                      : reminder.typeMetadata?.amount !== null &&
                          reminder.typeMetadata?.amount !== undefined
                        ? formatCurrencyAmount(
                            reminder.typeMetadata.amount,
                            paidCurrency
                          )
                        : 'Paid';
                  return (
                    <View
                      key={o.id}
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 12,
                        paddingVertical: 4,
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[typography.bodySm, { color: colors.onSurface }]}>
                          {formatEventTimestamp(o.completedAtUtc)}
                        </Text>
                        {meta.note ? (
                          <Text
                            style={[
                              typography.bodySm,
                              { color: colors.onSurfaceVariant, marginTop: 1 },
                            ]}
                            numberOfLines={1}
                          >
                            {meta.note}
                          </Text>
                        ) : null}
                      </View>
                      <Text
                        style={[
                          typography.labelLg,
                          { color: colors.success },
                        ]}
                      >
                        {amountText}
                      </Text>
                    </View>
                  );
                })}
            </Card>
          ) : null}

          <Card
            tone="low"
            onPress={() => router.push(`/reminders/${reminder.id}/edit`)}
            style={styles.summaryNavCard}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={typography.labelMd}>Recurrence & next occurrence</Text>
              <Text style={typography.titleMd}>
                {recurrenceRule
                  ? formatRecurrenceSummary(recurrenceRule)
                  : 'One-time reminder'}
              </Text>
              {reminder.dueAtUtc && isActive ? (
                <Text style={[typography.monoSm, { color: colors.primary }]}>
                  Next: {formatDueDateTime(reminder.dueAtUtc)}
                </Text>
              ) : null}
            </View>
            <AppIcon
              name="chevron_right"
              size={22}
              color={colors.onSurfaceVariant}
            />
          </Card>

          <Card tone="low" style={{ gap: spacing.sm }}>
            <Text style={typography.titleMd}>Activity history</Text>
            {activityItems.length === 0 ? (
              <Text style={typography.bodySm}>No activity recorded yet.</Text>
            ) : (
              activityItems.map((item) => (
                <View key={item.id} style={styles.historyRow}>
                  <Text
                    style={[typography.bodyMd, { color: colors.onSurface, flex: 1 }]}
                    numberOfLines={1}
                  >
                    {item.label}
                  </Text>
                  <Text style={typography.monoSm}>
                    {formatEventTimestamp(item.time)}
                  </Text>
                </View>
              ))
            )}
          </Card>

          <View style={styles.bottomActionRow}>
            <Button
              label={
                reminder.status === REMINDER_STATUSES.ARCHIVED
                  ? 'Unarchive'
                  : 'Archive'
              }
              icon={
                reminder.status === REMINDER_STATUSES.ARCHIVED
                  ? 'unarchive'
                  : 'archive'
              }
              variant="outlined"
              onPress={handleArchiveToggle}
              style={{ flex: 1 }}
            />
            <Button
              label="Delete"
              icon="delete"
              variant="danger"
              onPress={handleDelete}
              style={{ flex: 1 }}
            />
          </View>
        </ScrollView>
      )}

      <SnoozeSheet
        visible={showSnoozeSheet}
        reminderTitle={reminder?.title ?? ''}
        recurrenceNote={
          recurrenceRule
            ? `${formatRecurrenceSummary(recurrenceRule)} remains unchanged`
            : 'Postpones alert without changing due date'
        }
        defaultMinutes={defaultSnoozeMinutes}
        initialPreset={snoozePreset}
        onClose={() => setShowSnoozeSheet(false)}
        onConfirm={handleConfirmSnooze}
      />

      <CompleteBillModal
        visible={showPayModal}
        reminder={reminder}
        currencyCode={currencyCode}
        isSubmitting={isCompletingPayment}
        onConfirm={handleConfirmPayment}
        onClose={() => setShowPayModal(false)}
      />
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
    padding: 24,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  divider: {
    height: 1,
    opacity: 0.5,
  },
  dueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bigActionRow: {
    flexDirection: 'row',
    gap: 12,
  },
  bigActionBtn: {
    flex: 1,
    paddingVertical: 16,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  snoozeChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  summaryNavCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 2,
  },
  bottomActionRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
  },
});
