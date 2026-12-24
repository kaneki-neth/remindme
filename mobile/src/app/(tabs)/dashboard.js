import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { getDatabase } from '../../database/client';
import { buildDashboardSections } from '../../domain/dashboard/buckets';
import {
  PRIORITY_LABELS,
  PRIORITY_OPTIONS,
} from '../../domain/reminders/constants';
import { listCategories } from '../../repositories/categoryRepository';
import { listReminders } from '../../repositories/reminderRepository';
import { listTasks } from '../../repositories/taskRepository';
import { colors, radii, spacing, typography } from '../../theme';
import { formatDueDateTime } from '../../utils/datetime';

function DashboardItemRow({ item }) {
  const isReminder = item.itemType === 'reminder';
  const targetRoute = isReminder ? `/reminders/${item.id}` : `/tasks/${item.id}`;

  return (
    <Pressable
      style={({ pressed }) => [styles.itemCard, pressed && styles.pressed]}
      onPress={() => router.push(targetRoute)}
    >
      <View style={styles.itemHeader}>
        <View
          style={[
            styles.typeBadge,
            isReminder ? styles.reminderBadge : styles.taskBadge,
          ]}
        >
          <Text
            style={[
              styles.typeBadgeText,
              isReminder ? styles.reminderBadgeText : styles.taskBadgeText,
            ]}
          >
            {isReminder ? 'Reminder' : 'Task'}
          </Text>
        </View>
        <Text style={styles.priorityText}>
          {PRIORITY_LABELS[item.priority] ?? item.priority}
        </Text>
      </View>

      <Text style={styles.itemTitle} numberOfLines={2}>
        {item.title}
      </Text>

      <View style={styles.itemMeta}>
        <Text style={styles.metaText}>
          {item.dueAtUtc ? formatDueDateTime(item.dueAtUtc) : 'No due date'}
        </Text>
        {item.categoryName ? (
          <View style={styles.categoryChip}>
            <Text style={styles.categoryText}>{item.categoryName}</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

function DashboardSection({ title, items, emptyText, accentColor }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, accentColor && { color: accentColor }]}>
          {title}
        </Text>
        <Text style={styles.sectionCount}>{items.length}</Text>
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>{emptyText}</Text>
        </View>
      ) : (
        <View style={styles.sectionList}>
          {items.map((item) => (
            <DashboardItemRow key={`${item.itemType}-${item.id}`} item={item} />
          ))}
        </View>
      )}
    </View>
  );
}

export default function DashboardScreen() {
  const [reminders, setReminders] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  const [selectedPriority, setSelectedPriority] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDashboard = useCallback(async () => {
    setError(null);
    setIsLoading(true);
    try {
      const db = getDatabase();
      const [reminderRows, taskRows, categoryRows] = await Promise.all([
        listReminders(db, { status: null }),
        listTasks(db, { status: null }),
        listCategories(db),
      ]);
      setReminders(reminderRows);
      setTasks(taskRows);
      setCategories(categoryRows);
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

  const sections = useMemo(
    () =>
      buildDashboardSections({
        reminders,
        tasks,
        categoryId: selectedCategoryId,
        priority: selectedPriority,
      }),
    [reminders, tasks, selectedCategoryId, selectedPriority]
  );

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <View style={styles.quickActions}>
        <Pressable
          style={styles.quickButton}
          onPress={() => router.push('/reminders/new')}
        >
          <Text style={styles.quickButtonText}>+ Reminder</Text>
        </Pressable>
        <Pressable
          style={styles.quickButtonSecondary}
          onPress={() => router.push('/tasks/new')}
        >
          <Text style={styles.quickButtonSecondaryText}>+ Task</Text>
        </Pressable>
      </View>

      <View style={styles.filterCard}>
        <Text style={styles.filterLabel}>Priority</Text>
        <View style={styles.chipRow}>
          <Pressable
            style={[styles.chip, selectedPriority === null && styles.chipActive]}
            onPress={() => setSelectedPriority(null)}
          >
            <Text
              style={[
                styles.chipText,
                selectedPriority === null && styles.chipTextActive,
              ]}
            >
              All
            </Text>
          </Pressable>
          {PRIORITY_OPTIONS.map((opt) => {
            const active = selectedPriority === opt.value;
            return (
              <Pressable
                key={opt.value}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setSelectedPriority(active ? null : opt.value)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {categories.length > 0 ? (
          <>
            <Text style={[styles.filterLabel, { marginTop: spacing.xs }]}>Category</Text>
            <View style={styles.chipRow}>
              <Pressable
                style={[styles.chip, selectedCategoryId === null && styles.chipActive]}
                onPress={() => setSelectedCategoryId(null)}
              >
                <Text
                  style={[
                    styles.chipText,
                    selectedCategoryId === null && styles.chipTextActive,
                  ]}
                >
                  All
                </Text>
              </Pressable>
              {categories.map((cat) => {
                const active = selectedCategoryId === cat.id;
                return (
                  <Pressable
                    key={cat.id}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setSelectedCategoryId(active ? null : cat.id)}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {cat.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : null}
      </View>

      <DashboardSection
        title="Overdue"
        items={sections.overdue}
        emptyText="Nothing overdue right now."
        accentColor={sections.overdue.length > 0 ? colors.danger : undefined}
      />

      <DashboardSection
        title="Today"
        items={sections.today}
        emptyText="No reminders or tasks due later today."
      />

      <DashboardSection
        title="Upcoming"
        items={sections.upcoming}
        emptyText="No upcoming reminders or open tasks."
      />

      <DashboardSection
        title="Recently Completed (7 days)"
        items={sections.recentlyCompleted}
        emptyText="No items completed in the last 7 days."
      />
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
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  quickActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  quickButton: {
    flex: 1,
    backgroundColor: colors.primary,
    paddingVertical: spacing.sm + 2,
    borderRadius: radii.sm,
    alignItems: 'center',
  },
  quickButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
  quickButtonSecondary: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primary,
    paddingVertical: spacing.sm + 2,
    borderRadius: radii.sm,
    alignItems: 'center',
  },
  quickButtonSecondaryText: {
    color: colors.primary,
    fontWeight: '600',
    fontSize: 14,
  },
  filterCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.xs + 2,
  },
  filterLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
  },
  chip: {
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.xs + 1,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted,
  },
  chipActive: {
    backgroundColor: colors.primarySoft,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: colors.primary,
    fontWeight: '600',
  },
  section: {
    gap: spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    ...typography.heading,
  },
  sectionCount: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  sectionList: {
    gap: spacing.sm,
  },
  emptyBox: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    padding: spacing.md,
  },
  emptyText: {
    ...typography.caption,
  },
  itemCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.xs + 2,
  },
  pressed: {
    opacity: 0.85,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  typeBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  reminderBadge: {
    backgroundColor: colors.primarySoft,
  },
  taskBadge: {
    backgroundColor: colors.successSoft,
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  reminderBadgeText: {
    color: colors.primary,
  },
  taskBadgeText: {
    color: colors.success,
  },
  priorityText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  itemMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  metaText: {
    ...typography.caption,
  },
  categoryChip: {
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  categoryText: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  errorText: {
    fontSize: 14,
    color: colors.danger,
  },
});
