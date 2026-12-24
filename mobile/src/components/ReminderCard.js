import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  PRIORITY_LABELS,
  REMINDER_PRIORITIES,
  REMINDER_STATUSES,
} from '../domain/reminders/constants';
import { useTheme } from '../theme';
import { formatRelativeDueLabel } from '../utils/datetime';
import { AppIcon, Badge, Button } from './ui';

function getStatusBadge(reminder, { isOverdue, isAcknowledged, isSnoozed }) {
  if (reminder.status === REMINDER_STATUSES.COMPLETED) {
    return { label: 'Done', tone: 'success' };
  }
  if (reminder.status === REMINDER_STATUSES.ARCHIVED) {
    return { label: 'Archived', tone: 'neutral' };
  }
  if (isOverdue) {
    return { label: 'Overdue', tone: 'error' };
  }
  if (isAcknowledged) {
    return { label: 'Acknowledged', tone: 'warning' };
  }
  if (isSnoozed) {
    return { label: 'Remind again', tone: 'secondary' };
  }
  if (reminder.priority === REMINDER_PRIORITIES.URGENT) {
    return { label: 'Urgent', tone: 'error' };
  }
  if (reminder.priority === REMINDER_PRIORITIES.HIGH) {
    return { label: 'High', tone: 'primary' };
  }
  return {
    label: PRIORITY_LABELS[reminder.priority] ?? reminder.priority,
    tone: 'neutral',
  };
}

export function ReminderCard({
  reminder,
  onPress,
  isOverdue = false,
  isAcknowledged = false,
  isSnoozed = false,
  subtitleNote = null,
  showActions = false,
  onAcknowledge,
  onSnooze,
  onComplete,
}) {
  const { colors, typography, radii, spacing } = useTheme();
  const isCompleted = reminder.status === REMINDER_STATUSES.COMPLETED;
  const badge = getStatusBadge(reminder, {
    isOverdue,
    isAcknowledged,
    isSnoozed,
  });

  const metaParts = [];
  if (reminder.categoryName) {
    metaParts.push(reminder.categoryName);
  }
  if (reminder.dueAtUtc) {
    metaParts.push(
      isOverdue
        ? `Was due ${formatRelativeDueLabel(reminder.dueAtUtc)}`
        : formatRelativeDueLabel(reminder.dueAtUtc)
    );
  } else {
    metaParts.push('No due date');
  }
  if (!showActions && reminder.priority) {
    metaParts.push(`${PRIORITY_LABELS[reminder.priority] ?? reminder.priority} priority`);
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
          borderColor: isOverdue && !isCompleted
            ? colors.error
            : colors.outlineVariant,
          borderRadius: radii.lg,
          padding: spacing.lg,
          opacity: pressed ? 0.88 : 1,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          {isCompleted ? (
            <AppIcon
              name="check_circle"
              size={20}
              color={colors.success}
              style={{ marginTop: 1 }}
            />
          ) : null}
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
            {reminder.title}
          </Text>
        </View>
        <Badge label={badge.label} tone={badge.tone} />
      </View>

      <Text style={[typography.bodySm, { marginTop: 4 }]} numberOfLines={2}>
        {metaParts.join(' · ')}
      </Text>

      {subtitleNote ? (
        <Text
          style={[
            typography.bodySm,
            { color: colors.onSurfaceVariant, marginTop: 4 },
          ]}
          numberOfLines={2}
        >
          {subtitleNote}
        </Text>
      ) : reminder.description ? (
        <Text
          style={[
            typography.bodySm,
            { color: colors.onSurfaceVariant, marginTop: 4 },
          ]}
          numberOfLines={2}
        >
          {reminder.description}
        </Text>
      ) : null}

      {showActions && !isCompleted ? (
        <>
          <View
            style={[
              styles.divider,
              { backgroundColor: colors.outlineVariant, marginVertical: spacing.md },
            ]}
          />
          <View style={styles.actionsRow}>
            {!isAcknowledged ? (
              <Button
                label="Acknowledge"
                variant="secondary"
                size="sm"
                onPress={onAcknowledge}
                style={{ flex: 1.2 }}
              />
            ) : null}
            <Button
              label="Remind again"
              variant="outlined"
              size="sm"
              onPress={onSnooze}
              style={{ flex: 1.05 }}
            />
            <Button
              label="Complete"
              variant="primary"
              size="sm"
              onPress={onComplete}
              style={{ flex: 1.1 }}
            />
          </View>
        </>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    flex: 1,
  },
  divider: {
    height: 1,
    opacity: 0.5,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
