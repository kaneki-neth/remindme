import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { TaskCard } from '../../components/TaskCard';
import { getDatabase } from '../../database/client';
import { OPEN_TASK_STATUSES, TASK_STATUSES } from '../../domain/tasks/constants';
import { listTasks } from '../../repositories/taskRepository';
import { colors, radii, spacing, typography } from '../../theme';

const FILTERS = [
  { key: 'open', label: 'Open', statuses: OPEN_TASK_STATUSES },
  { key: TASK_STATUSES.COMPLETED, label: 'Completed', statuses: [TASK_STATUSES.COMPLETED] },
  {
    key: 'archived',
    label: 'Archived',
    statuses: [TASK_STATUSES.ARCHIVED, TASK_STATUSES.CANCELLED],
  },
];

export default function TasksScreen() {
  const [filterKey, setFilterKey] = useState('open');
  const [tasks, setTasks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadTasks = useCallback(async (activeKey) => {
    setError(null);
    setIsLoading(true);
    try {
      const db = getDatabase();
      const filter = FILTERS.find((f) => f.key === activeKey) ?? FILTERS[0];
      const rows = await listTasks(db, { statuses: filter.statuses });
      setTasks(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load tasks.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadTasks(filterKey);
    }, [filterKey, loadTasks])
  );

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <View style={styles.filterGroup}>
          {FILTERS.map((filter) => {
            const active = filterKey === filter.key;
            return (
              <Pressable
                key={filter.key}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setFilterKey(filter.key)}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active && styles.filterChipTextActive,
                  ]}
                >
                  {filter.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable style={styles.addButton} onPress={() => router.push('/tasks/new')}>
          <Text style={styles.addButtonText}>+ New</Text>
        </Pressable>
      </View>

      {error ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={tasks}
          keyExtractor={(item) => item.id}
          contentContainerStyle={
            tasks.length === 0 ? styles.emptyContainer : styles.listContent
          }
          renderItem={({ item }) => (
            <TaskCard task={item} onPress={() => router.push(`/tasks/${item.id}`)} />
          )}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>
                {filterKey === 'open'
                  ? 'No open tasks'
                  : filterKey === TASK_STATUSES.COMPLETED
                    ? 'No completed tasks'
                    : 'No archived or cancelled tasks'}
              </Text>
              <Text style={styles.emptyBody}>
                Tasks can exist on their own or have one or more reminders linked to them.
              </Text>
              {filterKey === 'open' ? (
                <Pressable
                  style={styles.emptyButton}
                  onPress={() => router.push('/tasks/new')}
                >
                  <Text style={styles.emptyButtonText}>Create Task</Text>
                </Pressable>
              ) : null}
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  filterGroup: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted,
  },
  filterChipActive: {
    backgroundColor: colors.primarySoft,
  },
  filterChipText: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  filterChipTextActive: {
    color: colors.primary,
    fontWeight: '600',
  },
  addButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 4,
    borderRadius: radii.sm,
  },
  addButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
  errorBanner: {
    backgroundColor: colors.dangerSoft,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  errorText: {
    color: colors.danger,
    fontSize: 13,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  emptyContainer: {
    flexGrow: 1,
    padding: spacing.lg,
    justifyContent: 'center',
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  emptyTitle: {
    ...typography.heading,
  },
  emptyBody: {
    ...typography.body,
  },
  emptyButton: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radii.sm,
    marginTop: spacing.xs,
  },
  emptyButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
});
