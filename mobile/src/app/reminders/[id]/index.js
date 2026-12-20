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
import { getDatabase } from '../../../database/client';
import {
  PRIORITY_LABELS,
  REMINDER_STATUSES,
  STATUS_LABELS,
} from '../../../domain/reminders/constants';
import { syncOneTimeScheduleForReminder } from '../../../features/notifications/scheduler';
import {
  archiveReminder,
  deleteReminder,
  unarchiveReminder,
} from '../../../features/reminders/useCases';
import { getReminderById } from '../../../repositories/reminderRepository';
import {
  getPrimaryOneTimeSchedule,
  SCHEDULING_STATUSES,
} from '../../../repositories/scheduleRepository';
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
      const [record, primarySchedule] = await Promise.all([
        getReminderById(db, reminderId),
        getPrimaryOneTimeSchedule(db, reminderId),
      ]);
      setReminder(record);
      setSchedule(primarySchedule);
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

  const handleRetrySchedule = async () => {
    if (!reminder) {
      return;
    }
    setError(null);
    try {
      const db = getDatabase();
      const nextSchedule = await syncOneTimeScheduleForReminder(db, reminder);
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
      const nextSchedule = await getPrimaryOneTimeSchedule(db, reminder.id);
      setReminder(updated);
      setSchedule(nextSchedule);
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
      'This will remove the reminder and cancel any scheduled local notification.',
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

  const isArchived = reminder.status === REMINDER_STATUSES.ARCHIVED;
  const scheduleStatusLabel = schedule
    ? SCHEDULE_STATUS_LABELS[schedule.schedulingStatus] ?? schedule.schedulingStatus
    : 'Not scheduled';

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <View style={styles.card}>
        <Text style={styles.title}>{reminder.title}</Text>

        {reminder.description ? (
          <Text style={styles.description}>{reminder.description}</Text>
        ) : (
          <Text style={styles.mutedText}>No description</Text>
        )}

        <View style={styles.divider} />

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Status</Text>
          <Text style={styles.metaValue}>
            {STATUS_LABELS[reminder.status] ?? reminder.status}
          </Text>
        </View>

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

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Due</Text>
          <Text style={styles.metaValue}>{formatDueDateTime(reminder.dueAtUtc)}</Text>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Timezone</Text>
          <Text style={styles.metaValue}>{reminder.timezoneId}</Text>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Notification</Text>
          <Text style={styles.metaValue}>{scheduleStatusLabel}</Text>
        </View>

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
    gap: spacing.lg,
  },
  centered: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.lg,
    gap: spacing.sm,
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
});
