import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  PRIORITY_LABELS,
  REMINDER_PRIORITIES,
} from '../domain/reminders/constants';
import { TASK_STATUSES } from '../domain/tasks/constants';
import { useTheme } from '../theme';
import { formatShortDate } from '../utils/datetime';
import { AppIcon, Badge } from './ui';

export function TaskCard({ task, linkedReminderTitle = null, onPress, onToggleComplete }) {
  const { colors, typography, radii, spacing } = useTheme();
  const isCompleted = task.status === TASK_STATUSES.COMPLETED;

  const priorityTone =
    task.priority === REMINDER_PRIORITIES.URGENT
      ? 'error'
      : task.priority === REMINDER_PRIORITIES.HIGH
        ? 'primary'
        : task.priority === REMINDER_PRIORITIES.NORMAL
          ? 'secondary'
          : 'neutral';

  const metaParts = [];
  if (task.categoryName) {
    metaParts.push(task.categoryName);
  }
  if (isCompleted) {
    metaParts.push(
      task.completedAtUtc
        ? `Completed ${formatShortDate(task.completedAtUtc)}`
        : 'Completed'
    );
  } else if (task.dueAtUtc) {
    metaParts.push(`Due ${formatShortDate(task.dueAtUtc)}`);
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: isCompleted
            ? colors.surfaceContainer
            : colors.surfaceContainerLow,
          borderColor: colors.outlineVariant,
          borderRadius: radii.lg,
          padding: spacing.lg,
          opacity: pressed ? 0.88 : 1,
        },
      ]}
    >
      <Pressable
        onPress={(e) => {
          e.stopPropagation?.();
          onToggleComplete?.(task);
        }}
        hitSlop={10}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isCompleted }}
        style={[
          styles.checkbox,
          {
            borderColor: isCompleted ? colors.success : colors.outline,
            backgroundColor: isCompleted ? colors.success : 'transparent',
            borderRadius: radii.pill,
          },
        ]}
      >
        {isCompleted ? (
          <AppIcon name="check" size={14} color={colors.onSuccess} />
        ) : null}
      </Pressable>

      <View style={{ flex: 1, gap: 4 }}>
        <View style={styles.titleRow}>
          <Text
            style={[
              typography.titleMd,
              { flex: 1 },
              isCompleted && {
                textDecorationLine: 'line-through',
                color: colors.onSurfaceVariant,
              },
            ]}
            numberOfLines={2}
          >
            {task.title}
          </Text>
          {!isCompleted ? (
            <Badge
              label={PRIORITY_LABELS[task.priority] ?? task.priority}
              tone={priorityTone}
            />
          ) : null}
        </View>

        {metaParts.length > 0 ? (
          <Text style={typography.bodySm}>{metaParts.join(' · ')}</Text>
        ) : null}

        {linkedReminderTitle && !isCompleted ? (
          <View style={styles.linkedRow}>
            <AppIcon name="notifications" size={14} color={colors.primary} />
            <Text
              style={[typography.labelSm, { color: colors.primary, flex: 1 }]}
              numberOfLines={1}
            >
              Linked: {linkedReminderTitle}
            </Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderWidth: 1,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderWidth: 1.8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  linkedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
});
