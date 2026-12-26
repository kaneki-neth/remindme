import { Pressable, StyleSheet, Text, Vibration, View } from 'react-native';
import { DEFAULT_CURRENCY_CODE } from '../domain/currency';
import {
  PRIORITY_LABELS,
  REMINDER_PRIORITIES,
  REMINDER_STATUSES,
} from '../domain/reminders/constants';
import {
  formatReminderTypeSummary,
  getReminderTypeInfo,
  REMINDER_TYPES,
} from '../domain/reminders/types';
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
  if (isSnoozed) {
    return { label: 'Remind again', tone: 'secondary' };
  }
  if (isOverdue) {
    return { label: 'Overdue', tone: 'error' };
  }
  if (isAcknowledged) {
    return { label: 'Acknowledged', tone: 'warning' };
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
  onLongPress,
  isOverdue = false,
  isAcknowledged = false,
  isSnoozed = false,
  snoozedUntilUtc = null,
  subtitleNote = null,
  currencyCode = DEFAULT_CURRENCY_CODE,
  showActions = false,
  onAcknowledge,
  onSnooze,
  onComplete,
}) {
  const { colors, typography, radii, spacing } = useTheme();
  const isCompleted = reminder.status === REMINDER_STATUSES.COMPLETED;
  const isSpecializedType =
    reminder.reminderType && reminder.reminderType !== REMINDER_TYPES.GENERAL;
  const typeInfo = isSpecializedType
    ? getReminderTypeInfo(reminder.reminderType)
    : null;
  const typeSummary = isSpecializedType
    ? formatReminderTypeSummary(reminder, currencyCode)
    : null;
  const badge = getStatusBadge(reminder, {
    isOverdue,
    isAcknowledged,
    isSnoozed,
  });

  const metaParts = [];
  if (typeInfo) {
    metaParts.push(typeInfo.shortLabel);
  }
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

  const handleLongPress = onLongPress
    ? () => {
        try {
          Vibration.vibrate(25);
        } catch {
          // Ignore if vibration is unavailable on device.
        }
        onLongPress();
      }
    : undefined;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={handleLongPress}
      delayLongPress={320}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: isCompleted
            ? colors.surfaceContainer
            : colors.surfaceContainerLow,
          borderColor:
            isSnoozed && !isCompleted
              ? colors.primary
              : isOverdue && !isCompleted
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
          ) : typeInfo ? (
            <AppIcon
              name={typeInfo.icon}
              size={19}
              color={colors.primary}
              style={{ marginTop: 2 }}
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

      {typeSummary ? (
        <View style={styles.typeSummaryRow}>
          <Text
            style={[
              typography.labelMd,
              {
                color: isCompleted ? colors.onSurfaceVariant : colors.primary,
              },
            ]}
            numberOfLines={1}
          >
            {typeSummary}
          </Text>
        </View>
      ) : null}

      {isSnoozed && snoozedUntilUtc && !isCompleted ? (
        <View style={styles.snoozeRow}>
          <AppIcon name="snooze" size={14} color={colors.primary} />
          <Text
            style={[typography.bodySm, { color: colors.primary, fontWeight: '500' }]}
            numberOfLines={1}
          >
            Reminding again {formatRelativeDueLabel(snoozedUntilUtc)}
          </Text>
        </View>
      ) : null}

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
  snoozeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  typeSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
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
