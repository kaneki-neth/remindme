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
import { ReminderCard } from '../../../components/ReminderCard';
import { getDatabase } from '../../../database/client';
import { PRIORITY_LABELS } from '../../../domain/reminders/constants';
import { TASK_STATUS_LABELS } from '../../../domain/tasks/constants';
import { getAvailableTaskTransitions } from '../../../domain/tasks/stateTransitions';
import { deleteTask, transitionTaskStatus } from '../../../features/tasks/useCases';
import { listRemindersByTaskId } from '../../../repositories/reminderRepository';
import { getTaskById } from '../../../repositories/taskRepository';
import { colors, radii, spacing, typography } from '../../../theme';
import { formatDueDateTime } from '../../../utils/datetime';

export default function TaskDetailScreen() {
  const { id } = useLocalSearchParams();
  const taskId = Array.isArray(id) ? id[0] : id;

  const [task, setTask] = useState(null);
  const [linkedReminders, setLinkedReminders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadTask = useCallback(async () => {
    if (!taskId) {
      setError('Invalid task ID.');
      setIsLoading(false);
      return;
    }

    setError(null);
    setIsLoading(true);
    try {
      const db = getDatabase();
      const [record, reminders] = await Promise.all([
        getTaskById(db, taskId),
        listRemindersByTaskId(db, taskId),
      ]);
      setTask(record);
      setLinkedReminders(reminders);
      if (!record) {
        setError('Task not found.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load task.');
    } finally {
      setIsLoading(false);
    }
  }, [taskId]);

  useFocusEffect(
    useCallback(() => {
      loadTask();
    }, [loadTask])
  );

  const handleTransition = async (nextStatus) => {
    if (!task) {
      return;
    }
    setError(null);
    try {
      const db = getDatabase();
      const result = await transitionTaskStatus(db, task.id, nextStatus);
      setTask(result.task);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update task status.');
    }
  };

  const handleDelete = () => {
    if (!task) {
      return;
    }

    Alert.alert(
      'Delete task?',
      'This removes the task. Any linked reminders will remain intact and unlinked.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const db = getDatabase();
              await deleteTask(db, task.id);
              router.back();
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Unable to delete task.');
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

  if (!task) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{error ?? 'Task not found.'}</Text>
      </View>
    );
  }

  const transitions = getAvailableTaskTransitions(task.status);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <View style={styles.card}>
        <Text style={styles.title}>{task.title}</Text>
        {task.description ? (
          <Text style={styles.description}>{task.description}</Text>
        ) : (
          <Text style={styles.mutedText}>No description</Text>
        )}

        <View style={styles.divider} />

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Status</Text>
          <Text style={styles.metaValue}>
            {TASK_STATUS_LABELS[task.status] ?? task.status}
          </Text>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Priority</Text>
          <Text style={styles.metaValue}>
            {PRIORITY_LABELS[task.priority] ?? task.priority}
          </Text>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Category</Text>
          <Text style={styles.metaValue}>{task.categoryName ?? 'None'}</Text>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Due</Text>
          <Text style={styles.metaValue}>{formatDueDateTime(task.dueAtUtc)}</Text>
        </View>

        {task.completedAtUtc ? (
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Completed at</Text>
            <Text style={styles.metaValue}>
              {formatDueDateTime(task.completedAtUtc)}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Update Status</Text>
        <View style={styles.chipRow}>
          {transitions.map((nextStatus) => (
            <Pressable
              key={nextStatus}
              style={styles.statusChip}
              onPress={() => handleTransition(nextStatus)}
            >
              <Text style={styles.statusChipText}>
                Mark {TASK_STATUS_LABELS[nextStatus] ?? nextStatus}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Linked Reminders</Text>
          <Pressable
            style={styles.smallPrimaryButton}
            onPress={() => router.push(`/reminders/new?taskId=${task.id}`)}
          >
            <Text style={styles.smallPrimaryButtonText}>+ Add Reminder</Text>
          </Pressable>
        </View>

        {linkedReminders.length === 0 ? (
          <Text style={styles.mutedText}>
            No reminders linked to this task. Tasks work fine without reminders.
          </Text>
        ) : (
          <View style={styles.linkedList}>
            {linkedReminders.map((rem) => (
              <ReminderCard
                key={rem.id}
                reminder={rem}
                onPress={() => router.push(`/reminders/${rem.id}`)}
              />
            ))}
          </View>
        )}
      </View>

      <View style={styles.actions}>
        <Pressable
          style={styles.primaryButton}
          onPress={() => router.push(`/tasks/${task.id}/edit`)}
        >
          <Text style={styles.primaryButtonText}>Edit Task</Text>
        </Pressable>

        <Pressable style={styles.dangerButton} onPress={handleDelete}>
          <Text style={styles.dangerButtonText}>Delete Task</Text>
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
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  statusChip: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 4,
    borderRadius: radii.sm,
  },
  statusChipText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '600',
  },
  smallPrimaryButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.sm,
  },
  smallPrimaryButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  linkedList: {
    gap: spacing.sm,
    marginTop: spacing.xs,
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
