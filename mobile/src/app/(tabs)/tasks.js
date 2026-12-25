import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TaskCard } from '../../components/TaskCard';
import { TourTarget } from '../../components/TourTarget';
import {
  EmptyState,
  IconButton,
  ScreenHeader,
  SectionHeader,
} from '../../components/ui';
import { getDatabase } from '../../database/client';
import { OPEN_TASK_STATUSES, TASK_STATUSES } from '../../domain/tasks/constants';
import { transitionTaskStatus } from '../../features/tasks/useCases';
import { listReminders } from '../../repositories/reminderRepository';
import { listTasks } from '../../repositories/taskRepository';
import { useTheme } from '../../theme';

export default function TasksScreen() {
  const { colors, typography, spacing } = useTheme();
  const [tasks, setTasks] = useState([]);
  const [linkedMap, setLinkedMap] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadTasks = useCallback(async () => {
    setError(null);
    setIsLoading(true);
    try {
      const db = getDatabase();
      const [taskRows, reminderRows] = await Promise.all([
        listTasks(db, { status: null }),
        listReminders(db, { status: null }),
      ]);
      const map = {};
      for (const r of reminderRows) {
        if (r.taskId && !map[r.taskId]) {
          map[r.taskId] = r.title;
        }
      }
      setTasks(taskRows);
      setLinkedMap(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load tasks.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadTasks();
    }, [loadTasks])
  );

  const openTasks = useMemo(
    () => tasks.filter((t) => OPEN_TASK_STATUSES.includes(t.status)),
    [tasks]
  );
  const completedTasks = useMemo(
    () => tasks.filter((t) => t.status === TASK_STATUSES.COMPLETED),
    [tasks]
  );

  const handleToggleComplete = async (task) => {
    try {
      const nextStatus =
        task.status === TASK_STATUSES.COMPLETED
          ? TASK_STATUSES.PENDING
          : TASK_STATUSES.COMPLETED;
      await transitionTaskStatus(getDatabase(), task.id, nextStatus);
      await loadTasks();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to update task status.'
      );
    }
  };

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <TourTarget id="tasks-header">
        <ScreenHeader
          title="Tasks"
          subtitle="Supporting checklist · Link reminders optionally"
          rightElement={
            <TourTarget id="tasks-add-btn">
              <IconButton
                icon="add"
                variant="tinted"
                size={42}
                accessibilityLabel="Add task"
                onPress={() => router.push('/tasks/new')}
              />
            </TourTarget>
          }
        />
      </TourTarget>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.sm,
            paddingBottom: spacing.section,
            gap: spacing.lg,
          }}
        >
          {error ? (
            <Text style={[typography.bodySm, { color: colors.error }]}>
              {error}
            </Text>
          ) : null}

          <View>
            <SectionHeader title="Open" rightText={`${openTasks.length}`} />
            {openTasks.length === 0 ? (
              <EmptyState
                icon="task_alt"
                title="No open tasks"
                body="Tasks can exist on their own or have reminders linked to them."
                actionLabel="Add task"
                onAction={() => router.push('/tasks/new')}
              />
            ) : (
              <View style={{ gap: spacing.md }}>
                {openTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    linkedReminderTitle={linkedMap[task.id] ?? null}
                    onPress={() => router.push(`/tasks/${task.id}`)}
                    onToggleComplete={handleToggleComplete}
                  />
                ))}
              </View>
            )}
          </View>

          {completedTasks.length > 0 ? (
            <View>
              <SectionHeader
                title="Completed"
                titleColor={colors.onSurfaceVariant}
                rightText={`${completedTasks.length}`}
              />
              <View style={{ gap: spacing.md }}>
                {completedTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onPress={() => router.push(`/tasks/${task.id}`)}
                    onToggleComplete={handleToggleComplete}
                  />
                ))}
              </View>
            </View>
          ) : null}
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
  },
});
