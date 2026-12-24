import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { getDatabase } from '../../../database/client';
import { formatRepeatSummary } from '../../../domain/notifications/repeatPlanner';
import { SNOOZE_PRESET_OPTIONS } from '../../../domain/notifications/snooze';
import { formatRecurrenceSummary } from '../../../domain/recurrence/calculator';
import {
  PRIORITY_LABELS,
  REMINDER_STATUSES,
  STATUS_LABELS,
} from '../../../domain/reminders/constants';
import {
  OCCURRENCE_STATUSES,
  OCCURRENCE_STATUS_LABELS,
} from '../../../domain/reminders/occurrenceState';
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
import { colors, radii, spacing, typography } from '../../../theme';
import { formatDueDateTime } from '../../../utils/datetime';

const SCHEDULE_STATUS_LABELS = {
  [SCHEDULING_STATUSES.SCHEDULED]: 'Scheduled',
  [SCHEDULING_STATUSES.FAILED]: 'Needs attention',
  [SCHEDULING_STATUSES.CANCELLED]: 'Cancelled',
  [SCHEDULING_STATUSES.UNSCHEDULED]: 'Not scheduled',
};

export default function ReminderDetailScreen() {
  const { id } = useLocalSearchParams();
  const reminderId = Array.isArray(id) ? id[0] : id;

  const [reminder, setReminder] = useState(null);
  const [schedule, setSchedule] = useState(null);
  const [recurrenceRule, setRecurrenceRule] = useState(null);
  const [occurrence, setOccurrence] = useState(null);
  const [occurrenceHistory, setOccurrenceHistory] = useState([]);
  const [activeSnooze, setActiveSnooze] = useState(null);
  const [showSnoozeOptions, setShowSnoozeOptions] = useState(false);
  const [customSnoozeDate, setCustomSnoozeDate] = useState(null);
  const [customPickerMode, setCustomPickerMode] = useState(null);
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
      const [record, primarySchedule, rule, latestOccurrence, history, snooze] =
        await Promise.all([
          getReminderById(db, reminderId),
          getPrimaryScheduleForReminder(db, reminderId),
          getRecurrenceRuleForReminder(db, reminderId),
          getLatestOccurrenceForReminder(db, reminderId),
          listOccurrencesForReminder(db, reminderId, { limit: 10 }),
          getLatestActiveSnooze(db, reminderId),
        ]);
      setReminder(record);
      setSchedule(primarySchedule);
      setRecurrenceRule(rule);
      setOccurrence(latestOccurrence);
      setOccurrenceHistory(history);
      setActiveSnooze(snooze);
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
    if (!reminder) {
      return;
    }
    setError(null);
    setActionMessage(null);
    try {
      const db = getDatabase();
      const result = await acknowledgeReminder(db, reminder.id);
      const [nextSchedule, history] = await Promise.all([
        getPrimaryScheduleForReminder(db, reminder.id),
        listOccurrencesForReminder(db, reminder.id, { limit: 10 }),
      ]);
      setOccurrence(result.occurrence);
      setSchedule(nextSchedule);
      setOccurrenceHistory(history);
      setActionMessage(
        result.changed
          ? 'Acknowledged. This reminder remains active until completed.'
          : 'Already acknowledged.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to acknowledge reminder.');
    }
  };

  const handleComplete = async () => {
    if (!reminder) {
      return;
    }
    setError(null);
    setActionMessage(null);
    try {
      const db = getDatabase();
      const result = await completeReminder(db, reminder.id);
      const [nextSchedule, nextSnooze, history] = await Promise.all([
        getPrimaryScheduleForReminder(db, reminder.id),
        getLatestActiveSnooze(db, reminder.id),
        listOccurrencesForReminder(db, reminder.id, { limit: 10 }),
      ]);
      setReminder(result.reminder);
      setOccurrence(result.nextOccurrence ?? result.occurrence);
      setSchedule(nextSchedule);
      setActiveSnooze(nextSnooze);
      setOccurrenceHistory(history);
      setShowSnoozeOptions(false);
      setActionMessage(
        result.nextOccurrence
          ? `Occurrence completed. Next occurrence scheduled for ${formatDueDateTime(
              result.nextOccurrence.scheduledForUtc
            )}.`
          : 'Marked completed and cancelled pending notifications.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete reminder.');
    }
  };

  const handleSnoozePreset = async (preset) => {
    if (!reminder) {
      return;
    }
    setError(null);
    setActionMessage(null);
    try {
      const db = getDatabase();
      const result = await snoozeReminder(db, reminder.id, { preset });
      if (result.error) {
        setError(result.error);
        return;
      }
      setActiveSnooze(result.snooze);
      setShowSnoozeOptions(false);
      setActionMessage(
        `Snoozed until ${formatDueDateTime(result.snooze.snoozedUntilUtc)}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to snooze reminder.');
    }
  };

  const openCustomSnoozePicker = () => {
    const defaultTarget = new Date(Date.now() + 30 * 60 * 1000);
    setCustomSnoozeDate(defaultTarget);
    setCustomPickerMode(Platform.OS === 'ios' ? 'datetime' : 'date');
  };

  const handleCustomPickerValueChange = async (_event, selectedDate) => {
    if (!selectedDate) {
      setCustomPickerMode(null);
      return;
    }

    if (Platform.OS === 'android') {
      if (customPickerMode === 'date') {
        setCustomSnoozeDate(selectedDate);
        setCustomPickerMode('time');
        return;
      }
      setCustomPickerMode(null);
      setCustomSnoozeDate(selectedDate);
      await applyCustomSnooze(selectedDate);
      return;
    }

    setCustomSnoozeDate(selectedDate);
  };

  const applyCustomSnooze = async (dateToUse) => {
    if (!reminder || !dateToUse) {
      return;
    }
    setError(null);
    setActionMessage(null);
    try {
      const db = getDatabase();
      const result = await snoozeReminder(db, reminder.id, { customDate: dateToUse });
      if (result.error) {
        setError(result.error);
        return;
      }
      setActiveSnooze(result.snooze);
      setShowSnoozeOptions(false);
      setCustomPickerMode(null);
      setActionMessage(
        `Snoozed until ${formatDueDateTime(result.snooze.snoozedUntilUtc)}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to snooze reminder.');
    }
  };

  const handleRetrySchedule = async () => {
    if (!reminder) {
      return;
    }
    setError(null);
    try {
      const db = getDatabase();
      const { schedule: nextSchedule } = await reconcileReminderNotifications(
        db,
        reminder.id
      );
      setSchedule(nextSchedule);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reschedule notification.');
    }
  };

  const handleToggleArchive = async () => {
    if (!reminder) {
      return;
    }

    try {
      const db = getDatabase();
      const updated =
        reminder.status === REMINDER_STATUSES.ARCHIVED
          ? await unarchiveReminder(db, reminder.id)
          : await archiveReminder(db, reminder.id);
      const [nextSchedule, nextSnooze] = await Promise.all([
        getPrimaryScheduleForReminder(db, reminder.id),
        getLatestActiveSnooze(db, reminder.id),
      ]);
      setReminder(updated);
      setSchedule(nextSchedule);
      setActiveSnooze(nextSnooze);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update status.');
    }
  };

  const handleDelete = () => {
    if (!reminder) {
      return;
    }

    Alert.alert(
      'Delete reminder?',
      'This will remove the reminder and cancel any scheduled or snoozed local notifications.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const db = getDatabase();
              await deleteReminder(db, reminder.id);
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

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!reminder) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{error ?? 'Reminder not found.'}</Text>
      </View>
    );
  }

  const isActive = reminder.status === REMINDER_STATUSES.ACTIVE;
  const isArchived = reminder.status === REMINDER_STATUSES.ARCHIVED;
  const isAcknowledged = occurrence?.status === OCCURRENCE_STATUSES.ACKNOWLEDGED;
  const scheduleStatusLabel = schedule
    ? SCHEDULE_STATUS_LABELS[schedule.schedulingStatus] ?? schedule.schedulingStatus
    : 'Not scheduled';
  const occurrenceStatusLabel = occurrence
    ? OCCURRENCE_STATUS_LABELS[occurrence.status] ?? occurrence.status
    : 'Pending';

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      {actionMessage ? (
        <View style={styles.infoBanner}>
          <Text style={styles.infoBannerText}>{actionMessage}</Text>
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.title}>{reminder.title}</Text>

        {reminder.description ? (
          <Text style={styles.description}>{reminder.description}</Text>
        ) : (
          <Text style={styles.mutedText}>No description</Text>
        )}

        <View style={styles.divider} />

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Reminder status</Text>
          <Text style={styles.metaValue}>
            {STATUS_LABELS[reminder.status] ?? reminder.status}
          </Text>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Occurrence state</Text>
          <Text style={styles.metaValue}>{occurrenceStatusLabel}</Text>
        </View>

        {occurrence?.acknowledgedAtUtc ? (
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Acknowledged at</Text>
            <Text style={styles.metaValue}>
              {formatDueDateTime(occurrence.acknowledgedAtUtc)}
            </Text>
          </View>
        ) : null}

        {occurrence?.completedAtUtc ? (
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Completed at</Text>
            <Text style={styles.metaValue}>
              {formatDueDateTime(occurrence.completedAtUtc)}
            </Text>
          </View>
        ) : null}

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Priority</Text>
          <Text style={styles.metaValue}>
            {PRIORITY_LABELS[reminder.priority] ?? reminder.priority}
          </Text>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Category</Text>
          <Text style={styles.metaValue}>{reminder.categoryName ?? 'None'}</Text>
        </View>

        {reminder.taskId && reminder.taskTitle ? (
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Linked task</Text>
            <Pressable onPress={() => router.push(`/tasks/${reminder.taskId}`)}>
              <Text style={[styles.metaValue, { color: colors.primary }]}>
                {reminder.taskTitle}
              </Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Due</Text>
          <Text style={styles.metaValue}>{formatDueDateTime(reminder.dueAtUtc)}</Text>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Timezone</Text>
          <Text style={styles.metaValue}>{reminder.timezoneId}</Text>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Recurrence</Text>
          <Text style={styles.metaValue}>{formatRecurrenceSummary(recurrenceRule)}</Text>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Repeat alerts</Text>
          <Text style={styles.metaValue}>{formatRepeatSummary(schedule)}</Text>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Notification</Text>
          <Text style={styles.metaValue}>{scheduleStatusLabel}</Text>
        </View>

        {activeSnooze ? (
          <View style={styles.snoozeBanner}>
            <Text style={styles.snoozeBannerText}>
              Snoozed until {formatDueDateTime(activeSnooze.snoozedUntilUtc)}
            </Text>
          </View>
        ) : null}

        {schedule?.lastError ? (
          <View style={styles.scheduleNotice}>
            <Text style={styles.scheduleNoticeText}>{schedule.lastError}</Text>
            {schedule.schedulingStatus === SCHEDULING_STATUSES.FAILED ? (
              <Pressable style={styles.retryChip} onPress={handleRetrySchedule}>
                <Text style={styles.retryChipText}>Retry Scheduling</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>

      {isActive ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Reminder Actions</Text>
          <View style={styles.actionRow}>
            <Pressable
              style={[
                styles.ackButton,
                isAcknowledged && styles.ackButtonDone,
              ]}
              onPress={handleAcknowledge}
              disabled={isAcknowledged}
            >
              <Text
                style={[
                  styles.ackButtonText,
                  isAcknowledged && styles.ackButtonDoneText,
                ]}
              >
                {isAcknowledged ? 'Acknowledged' : 'Acknowledge'}
              </Text>
            </Pressable>

            <Pressable
              style={styles.snoozeButton}
              onPress={() => setShowSnoozeOptions((prev) => !prev)}
            >
              <Text style={styles.snoozeButtonText}>Snooze</Text>
            </Pressable>

            <Pressable style={styles.completeButton} onPress={handleComplete}>
              <Text style={styles.completeButtonText}>Complete</Text>
            </Pressable>
          </View>

          <Text style={styles.mutedText}>
            Acknowledge records that you saw this reminder without marking it complete.
          </Text>

          {showSnoozeOptions ? (
            <View style={styles.snoozePanel}>
              <Text style={styles.metaLabel}>Snooze until</Text>
              <View style={styles.chipRow}>
                {SNOOZE_PRESET_OPTIONS.map((option) => (
                  <Pressable
                    key={option.key}
                    style={styles.chip}
                    onPress={() => handleSnoozePreset(option.key)}
                  >
                    <Text style={styles.chipText}>{option.label}</Text>
                  </Pressable>
                ))}
                <Pressable style={styles.chip} onPress={openCustomSnoozePicker}>
                  <Text style={styles.chipText}>Custom…</Text>
                </Pressable>
              </View>

              {customPickerMode && customSnoozeDate ? (
                <View style={styles.pickerContainer}>
                  <DateTimePicker
                    value={customSnoozeDate}
                    mode={customPickerMode}
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    onValueChange={handleCustomPickerValueChange}
                    onDismiss={() => setCustomPickerMode(null)}
                  />
                  {Platform.OS === 'ios' ? (
                    <Pressable
                      style={styles.retryChip}
                      onPress={() => applyCustomSnooze(customSnoozeDate)}
                    >
                      <Text style={styles.retryChipText}>Confirm Snooze</Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}

      {occurrenceHistory.length > 0 ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Occurrence History</Text>
          {occurrenceHistory.map((item) => (
            <View key={item.id} style={styles.historyRow}>
              <Text style={styles.historyDate}>
                {item.scheduledForUtc
                  ? formatDueDateTime(item.scheduledForUtc)
                  : formatDueDateTime(item.createdAtUtc)}
              </Text>
              <Text style={styles.historyStatus}>
                {OCCURRENCE_STATUS_LABELS[item.status] ?? item.status}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.actions}>
        <Pressable
          style={styles.primaryButton}
          onPress={() => router.push(`/reminders/${reminder.id}/edit`)}
        >
          <Text style={styles.primaryButtonText}>Edit Reminder</Text>
        </Pressable>

        <Pressable style={styles.secondaryButton} onPress={handleToggleArchive}>
          <Text style={styles.secondaryButtonText}>
            {isArchived ? 'Restore to Active' : 'Archive Reminder'}
          </Text>
        </Pressable>

        <Pressable style={styles.dangerButton} onPress={handleDelete}>
          <Text style={styles.dangerButtonText}>Delete Reminder</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  centered: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  infoBanner: {
    backgroundColor: colors.successSoft,
    borderRadius: radii.sm,
    padding: spacing.sm + 4,
  },
  infoBannerText: {
    fontSize: 13,
    color: colors.success,
    fontWeight: '500',
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.heading,
  },
  title: {
    ...typography.title,
  },
  description: {
    ...typography.body,
    color: colors.textPrimary,
  },
  mutedText: {
    ...typography.caption,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  metaLabel: {
    ...typography.caption,
    fontWeight: '600',
  },
  metaValue: {
    fontSize: 14,
    color: colors.textPrimary,
    fontWeight: '500',
    flexShrink: 1,
    textAlign: 'right',
  },
  snoozeBanner: {
    backgroundColor: colors.primarySoft,
    borderRadius: radii.sm,
    padding: spacing.sm + 2,
    marginTop: spacing.xs,
  },
  snoozeBannerText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  scheduleNotice: {
    backgroundColor: '#FEF3C7',
    borderRadius: radii.sm,
    padding: spacing.sm + 4,
    marginTop: spacing.xs,
    gap: spacing.sm,
  },
  scheduleNoticeText: {
    fontSize: 13,
    color: '#92400E',
  },
  retryChip: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.sm,
  },
  retryChipText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  ackButton: {
    flex: 1,
    backgroundColor: colors.primarySoft,
    paddingVertical: spacing.sm + 2,
    borderRadius: radii.sm,
    alignItems: 'center',
  },
  ackButtonDone: {
    backgroundColor: colors.surfaceMuted,
  },
  ackButtonText: {
    color: colors.primary,
    fontWeight: '600',
    fontSize: 14,
  },
  ackButtonDoneText: {
    color: colors.textMuted,
  },
  snoozeButton: {
    flex: 1,
    backgroundColor: colors.surfaceMuted,
    paddingVertical: spacing.sm + 2,
    borderRadius: radii.sm,
    alignItems: 'center',
  },
  snoozeButtonText: {
    color: colors.textPrimary,
    fontWeight: '600',
    fontSize: 14,
  },
  completeButton: {
    flex: 1,
    backgroundColor: colors.success,
    paddingVertical: spacing.sm + 2,
    borderRadius: radii.sm,
    alignItems: 'center',
  },
  completeButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
  snoozePanel: {
    marginTop: spacing.xs,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.sm,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  pickerContainer: {
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
  actions: {
    gap: spacing.sm,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.sm + 4,
    borderRadius: radii.sm,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 15,
  },
  secondaryButton: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.sm + 4,
    borderRadius: radii.sm,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: colors.textPrimary,
    fontWeight: '600',
    fontSize: 15,
  },
  dangerButton: {
    backgroundColor: colors.dangerSoft,
    paddingVertical: spacing.sm + 4,
    borderRadius: radii.sm,
    alignItems: 'center',
  },
  dangerButtonText: {
    color: colors.danger,
    fontWeight: '600',
    fontSize: 15,
  },
  errorText: {
    fontSize: 14,
    color: colors.danger,
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  historyDate: {
    fontSize: 13,
    color: colors.textPrimary,
  },
  historyStatus: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
});
