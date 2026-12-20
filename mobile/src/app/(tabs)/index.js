import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing, typography } from '../../theme';

export default function RemindersScreen() {
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
    >
      <View style={styles.badge}>
        <Text style={styles.badgeText}>Local-first · No account required</Text>
      </View>

      <Text style={styles.title}>RemindMe</Text>
      <Text style={styles.tagline}>Never miss what matters.</Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>No reminders yet</Text>
        <Text style={styles.cardBody}>
          The local foundation is running offline with SQLite storage. Reminder
          creation, editing, and lists will be added in Phase 2.
        </Text>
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
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    marginBottom: spacing.md,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  title: {
    ...typography.title,
    marginBottom: spacing.xs,
  },
  tagline: {
    ...typography.body,
    marginBottom: spacing.lg,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.lg,
  },
  cardTitle: {
    ...typography.heading,
    marginBottom: spacing.sm,
  },
  cardBody: {
    ...typography.body,
  },
});
