import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ReminderCard } from '../../../components/ReminderCard';
import {
  AppIcon,
  Badge,
  Button,
  Card,
  ScreenHeader,
  SectionHeader,
} from '../../../components/ui';
import { getDatabase } from '../../../database/client';
import { PRIORITY_LABELS } from '../../../domain/reminders/constants';
import { TASK_STATUS_LABELS } from '../../../domain/tasks/constants';
import { getAvailableTaskTransitions } from '../../../domain/tasks/stateTransitions';
import {
  deleteTask,
  transitionTaskStatus,
} from '../../../features/tasks/useCases';
import { listRemindersByTaskId } from '../../../repositories/reminderRepository';
import { getTaskById } from '../../../repositories/taskRepository';
import { useTheme } from '../../../theme';
import { formatDueDateTime } from '../../../utils/datetime';

export default function TaskDetailScreen() {
  const { id } = useLocalSearchParams();
  const taskId = Array.isArray(id) ? id[0] : id;
  const { colors, typography, spacing } = useTheme();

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
    if (!task) return;
    try {
      await transitionTaskStatus(getDatabase(), task.id, nextStatus);
      await loadTask();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update task.');
    }
  };

  const handleDelete = () => {
    if (!task) return;
    Alert.alert(
      'Delete task?',
      'Any linked reminders will remain intact as standalone reminders.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteTask(getDatabase(), task.id);
              router.back();
            } catch (err) {
              setError(
                err instanceof Error ? err.message : 'Unable to delete task.'
              );
            }
          },
        },
      ]
    );
  };

  const transitions = task ? getAvailableTaskTransitions(task.status) : [];

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
      edges={['top', 'bottom']}
    >
      <ScreenHeader
        title="Task details"
        leftIcon="arrow_back"
        onLeftPress={() => router.back()}
        bordered
        rightElement={
          task ? (
            <Button
              label="Edit"
              icon="edit"
              variant="outlined"
              size="sm"
              onPress={() => router.push(`/tasks/${task.id}/edit`)}
            />
          ) : null
        }
      />

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : !task ? (
        <View style={styles.centered}>
          <Text style={[typography.bodyMd, { color: colors.error }]}>
            {error ?? 'Task not found.'}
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
              <Text style={[typography.bodySm, { color: colors.onErrorContainer }]}>
                {error}
              </Text>
            </Card>
          ) : null}

          <Card tone="low" style={{ gap: spacing.sm }}>
            <View style={styles.pillRow}>
              <Badge
                label={TASK_STATUS_LABELS[task.status] ?? task.status}
                tone={task.status === 'completed' ? 'success' : 'primary'}
              />
              {task.categoryName ? (
                <Badge label={task.categoryName} tone="secondary" />
              ) : null}
              <Badge
                label={`${PRIORITY_LABELS[task.priority] ?? task.priority} priority`}
                tone="neutral"
              />
            </View>

            <Text style={typography.headlineLg}>{task.title}</Text>
            {task.description ? (
              <Text style={typography.bodyMd}>{task.description}</Text>
            ) : null}

            {task.dueAtUtc ? (
              <View style={styles.dueRow}>
                <AppIcon name="calendar" size={16} color={colors.primary} />
                <Text style={[typography.monoSm, { color: colors.onSurface }]}>
                  Due {formatDueDateTime(task.dueAtUtc)}
                </Text>
              </View>
            ) : null}
          </Card>

          {transitions.length > 0 ? (
            <Card tone="low" style={{ gap: spacing.sm }}>
              <Text style={typography.titleMd}>Update status</Text>
              <View style={styles.pillRow}>
                {transitions.map((nextStatus) => (
                  <Button
                    key={nextStatus}
                    label={TASK_STATUS_LABELS[nextStatus] ?? nextStatus}
                    variant={nextStatus === 'completed' ? 'primary' : 'secondary'}
                    size="sm"
                    onPress={() => handleTransition(nextStatus)}
                  />
                ))}
              </View>
            </Card>
          ) : null}

          <View>
            <SectionHeader
              title="Linked reminders"
              rightText="+ Link reminder"
              onRightPress={() => router.push(`/reminders/new?taskId=${task.id}`)}
            />
            {linkedReminders.length === 0 ? (
              <Card tone="low">
                <Text style={typography.bodySm}>
                  No reminders linked to this task yet.
                </Text>
              </Card>
            ) : (
              <View style={{ gap: spacing.sm }}>
                {linkedReminders.map((r) => (
                  <ReminderCard
                    key={r.id}
                    reminder={r}
                    onPress={() => router.push(`/reminders/${r.id}`)}
                  />
                ))}
              </View>
            )}
          </View>

          <Button
            label="Delete task"
            icon="delete"
            variant="danger"
            fullWidth
            onPress={handleDelete}
          />
        </ScrollView>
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
    padding: 24,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  dueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
});
