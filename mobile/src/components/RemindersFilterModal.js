import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { REMINDER_TYPE_OPTIONS } from '../domain/reminders/types';
import { useTheme } from '../theme';
import { AppIcon, Button, Chip } from './ui';

export const REMINDER_SORT_OPTIONS = [
  { value: 'soonest', label: 'Soonest due' },
  { value: 'priority', label: 'Highest priority' },
  { value: 'newest', label: 'Recently added' },
];

export function RemindersFilterModal({
  visible,
  typeFilter,
  categoryId,
  sortBy,
  categories = [],
  onChangeType,
  onChangeCategory,
  onChangeSort,
  onReset,
  onClose,
}) {
  const { colors, typography, radii, spacing } = useTheme();
  const hasAny =
    Boolean(typeFilter) || Boolean(categoryId) || sortBy !== 'soonest';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.outlineVariant,
              borderRadius: radii.xl,
              padding: spacing.lg,
            },
          ]}
        >
          <View style={styles.headerRow}>
            <Text style={[typography.titleLg, { flex: 1 }]}>
              Filters & sort
            </Text>
            {hasAny ? (
              <Pressable onPress={onReset} hitSlop={8}>
                <Text style={[typography.labelMd, { color: colors.error }]}>
                  Reset
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityLabel="Close filters"
            >
              <AppIcon name="close" size={22} color={colors.onSurfaceVariant} />
            </Pressable>
          </View>

          <ScrollView
            style={{ maxHeight: 430, marginTop: spacing.md }}
            contentContainerStyle={{ gap: spacing.lg, paddingBottom: spacing.md }}
          >
            <View style={{ gap: spacing.xs }}>
              <Text style={typography.labelMd}>Sort by</Text>
              <View style={styles.chipWrap}>
                {REMINDER_SORT_OPTIONS.map((opt) => (
                  <Chip
                    key={opt.value}
                    label={opt.label}
                    selected={sortBy === opt.value}
                    onPress={() => onChangeSort(opt.value)}
                  />
                ))}
              </View>
            </View>

            <View style={{ gap: spacing.xs }}>
              <Text style={typography.labelMd}>Reminder type</Text>
              <View style={styles.chipWrap}>
                <Chip
                  label="All types"
                  selected={typeFilter === null}
                  onPress={() => onChangeType(null)}
                />
                {REMINDER_TYPE_OPTIONS.map((opt) => (
                  <Chip
                    key={opt.value}
                    label={opt.shortLabel}
                    icon={opt.icon}
                    selected={typeFilter === opt.value}
                    onPress={() =>
                      onChangeType(typeFilter === opt.value ? null : opt.value)
                    }
                  />
                ))}
              </View>
            </View>

            {categories.length > 0 ? (
              <View style={{ gap: spacing.xs }}>
                <Text style={typography.labelMd}>Category</Text>
                <View style={styles.chipWrap}>
                  <Chip
                    label="All categories"
                    tone="secondary"
                    selected={categoryId === null}
                    onPress={() => onChangeCategory(null)}
                  />
                  {categories.map((cat) => (
                    <Chip
                      key={cat.id}
                      label={cat.name}
                      tone="secondary"
                      selected={categoryId === cat.id}
                      onPress={() =>
                        onChangeCategory(categoryId === cat.id ? null : cat.id)
                      }
                    />
                  ))}
                </View>
              </View>
            ) : null}
          </ScrollView>

          <Button
            label="Done"
            variant="primary"
            size="md"
            fullWidth
            onPress={onClose}
            style={{ marginTop: spacing.sm }}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  sheet: {
    borderWidth: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
