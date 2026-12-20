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
import { ReminderCard } from '../../components/ReminderCard';
import { getDatabase } from '../../database/client';
import { REMINDER_STATUSES } from '../../domain/reminders/constants';
import { listReminders } from '../../repositories/reminderRepository';
import { colors, radii, spacing, typography } from '../../theme';

const FILTERS = [
  { key: REMINDER_STATUSES.ACTIVE, label: 'Active' },
  { key: REMINDER_STATUSES.COMPLETED, label: 'Completed' },
  { key: REMINDER_STATUSES.ARCHIVED, label: 'Archived' },
];

export default function RemindersScreen() {
  const [filterStatus, setFilterStatus] = useState(REMINDER_STATUSES.ACTIVE);
  const [reminders, setReminders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadReminders = useCallback(async (status) => {
    setError(null);
    setIsLoading(true);
    try {
      const db = getDatabase();
      const rows = await listReminders(db, { status });
      setReminders(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reminders.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadReminders(filterStatus);
    }, [filterStatus, loadReminders])
  );

  return (
    <View style={styles.screen}>
      <View style={styles.topBar}>
        <View style={styles.filterGroup}>
          {FILTERS.map((filter) => {
            const active = filterStatus === filter.key;
            return (
              <Pressable
                key={filter.key}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setFilterStatus(filter.key)}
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

        <Pressable
          style={styles.addButton}
          onPress={() => router.push('/reminders/new')}
        >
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
          data={reminders}
          keyExtractor={(item) => item.id}
          contentContainerStyle={
            reminders.length === 0 ? styles.emptyContainer : styles.listContent
          }
          renderItem={({ item }) => (
            <ReminderCard
              reminder={item}
              onPress={() => router.push(`/reminders/${item.id}`)}
            />
          )}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>
                {filterStatus === REMINDER_STATUSES.ACTIVE
                  ? 'No active reminders'
                  : filterStatus === REMINDER_STATUSES.COMPLETED
                    ? 'No completed reminders'
                    : 'No archived reminders'}
              </Text>
              <Text style={styles.emptyBody}>
                {filterStatus === REMINDER_STATUSES.ACTIVE
                  ? 'Create a reminder to store it locally on this device. Works completely offline.'
                  : filterStatus === REMINDER_STATUSES.COMPLETED
                    ? 'Completed reminders will appear here after you mark them complete.'
                    : 'Archived reminders will appear here when you archive them from their detail screen.'}
              </Text>
              {filterStatus === REMINDER_STATUSES.ACTIVE ? (
                <Pressable
                  style={styles.emptyButton}
                  onPress={() => router.push('/reminders/new')}
                >
                  <Text style={styles.emptyButtonText}>Create Reminder</Text>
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
