import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { REMINDER_STATUSES } from '../domain/reminders/constants';
import { useTheme } from '../theme';
import { AppIcon, Button } from './ui';

export function ReminderQuickActionsModal({
  visible,
  reminder,
  isBusy = false,
  onClose,
  onArchive,
  onUnarchive,
  onDelete,
}) {
  const { colors, typography, radii, spacing } = useTheme();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    if (!visible) {
      setConfirmingDelete(false);
    }
  }, [visible, reminder?.id]);

  if (!reminder) {
    return null;
  }

  const isArchived = reminder.status === REMINDER_STATUSES.ARCHIVED;

  const handleArchivePress = () => {
    if (isBusy) {
      return;
    }
    if (isArchived) {
      onUnarchive?.(reminder);
    } else {
      onArchive?.(reminder);
    }
  };

  const handleDeletePress = () => {
    if (isBusy) {
      return;
    }
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    onDelete?.(reminder);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surfaceContainerLow,
              borderColor: colors.outlineVariant,
              borderRadius: radii.xl,
              padding: spacing.lg,
              gap: spacing.md,
            },
          ]}
        >
          <View style={styles.header}>
            <Text style={typography.titleMd} numberOfLines={2}>
              {reminder.title}
            </Text>
            <Text style={[typography.bodySm, { marginTop: 2 }]}>
              Quick actions
            </Text>
          </View>

          <View style={{ gap: spacing.sm }}>
            <Pressable
              onPress={handleArchivePress}
              disabled={isBusy}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.actionRow,
                {
                  backgroundColor: colors.surfaceContainer,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.md,
                  padding: spacing.md,
                  opacity: isBusy ? 0.5 : pressed ? 0.82 : 1,
                },
              ]}
            >
              <View
                style={[
                  styles.iconCircle,
                  {
                    backgroundColor: colors.secondaryContainer,
                    borderRadius: radii.pill,
                  },
                ]}
              >
                <AppIcon
                  name={isArchived ? 'unarchive' : 'archive'}
                  size={20}
                  color={colors.onSecondaryContainer}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={typography.labelLg}>
                  {isArchived ? 'Unarchive reminder' : 'Archive reminder'}
                </Text>
                <Text style={[typography.bodySm, { marginTop: 2 }]}>
                  {isArchived
                    ? 'Restore to your active reminders list'
                    : 'Hide from active lists and pause its alerts'}
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={handleDeletePress}
              disabled={isBusy}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.actionRow,
                {
                  backgroundColor: confirmingDelete
                    ? colors.error
                    : colors.errorContainer,
                  borderColor: colors.error,
                  borderRadius: radii.md,
                  padding: spacing.md,
                  opacity: isBusy ? 0.5 : pressed ? 0.85 : 1,
                },
              ]}
            >
              <View
                style={[
                  styles.iconCircle,
                  {
                    backgroundColor: confirmingDelete
                      ? colors.onError
                      : colors.error,
                    borderRadius: radii.pill,
                  },
                ]}
              >
                <AppIcon
                  name="delete"
                  size={20}
                  color={confirmingDelete ? colors.error : colors.onError}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    typography.labelLg,
                    {
                      color: confirmingDelete
                        ? colors.onError
                        : colors.onErrorContainer,
                    },
                  ]}
                >
                  {confirmingDelete ? 'Tap again to delete' : 'Delete reminder'}
                </Text>
                <Text
                  style={[
                    typography.bodySm,
                    {
                      color: confirmingDelete
                        ? colors.onError
                        : colors.onErrorContainer,
                      marginTop: 2,
                    },
                  ]}
                >
                  {confirmingDelete
                    ? 'This removes the reminder and cancels all alerts'
                    : 'Remove this reminder permanently'}
                </Text>
              </View>
            </Pressable>
          </View>

          <Button
            label="Cancel"
            variant="outlined"
            size="md"
            fullWidth
            disabled={isBusy}
            onPress={onClose}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 14, 8, 0.58)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  sheet: {
    borderWidth: 1,
  },
  header: {
    paddingHorizontal: 2,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
  },
  iconCircle: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
