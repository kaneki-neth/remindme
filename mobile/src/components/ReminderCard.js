import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PRIORITY_LABELS, REMINDER_PRIORITIES } from '../domain/reminders/constants';
import { colors, radii, spacing, typography } from '../theme';
import { formatDueDateTime } from '../utils/datetime';

const PRIORITY_STYLES = {
  [REMINDER_PRIORITIES.LOW]: { bg: colors.surfaceMuted, text: colors.textSecondary },
  [REMINDER_PRIORITIES.NORMAL]: { bg: colors.primarySoft, text: colors.primary },
  [REMINDER_PRIORITIES.HIGH]: { bg: '#FEF3C7', text: '#B45309' },
  [REMINDER_PRIORITIES.URGENT]: { bg: colors.dangerSoft, text: colors.danger },
};

export function ReminderCard({ reminder, onPress }) {
  const priorityStyle = PRIORITY_STYLES[reminder.priority] ?? PRIORITY_STYLES.normal;

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <View style={styles.headerRow}>
        <Text style={styles.title} numberOfLines={2}>
          {reminder.title}
        </Text>
        <View style={[styles.badge, { backgroundColor: priorityStyle.bg }]}>
          <Text style={[styles.badgeText, { color: priorityStyle.text }]}>
            {PRIORITY_LABELS[reminder.priority] ?? reminder.priority}
          </Text>
        </View>
      </View>

      {reminder.description ? (
        <Text style={styles.description} numberOfLines={2}>
          {reminder.description}
        </Text>
      ) : null}

      <View style={styles.metaRow}>
        <Text style={styles.metaText}>{formatDueDateTime(reminder.dueAtUtc)}</Text>
        {reminder.categoryName ? (
          <View style={styles.categoryChip}>
            <Text style={styles.categoryText}>{reminder.categoryName}</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  cardPressed: {
    opacity: 0.85,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  title: {
    ...typography.heading,
    flex: 1,
  },
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  description: {
    ...typography.body,
    fontSize: 14,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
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
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '500',
  },
});
