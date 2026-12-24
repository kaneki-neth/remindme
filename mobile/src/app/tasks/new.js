import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { TaskForm } from '../../components/TaskForm';
import { AppIcon, Button, Card, IconButton } from '../../components/ui';
import { getDatabase } from '../../database/client';
import { createTask, TaskValidationError } from '../../features/tasks/useCases';
import { listCategories } from '../../repositories/categoryRepository';
import { useTheme } from '../../theme';
import { formatDueDateTime } from '../../utils/datetime';

export default function NewTaskScreen() {
  const { colors, typography, radii, spacing } = useTheme();
  const [categories, setCategories] = useState([]);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [savedTaskForPrompt, setSavedTaskForPrompt] = useState(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const db = getDatabase();
        const rows = await listCategories(db);
        if (active) {
          setCategories(rows);
        }
      } catch {
        // Categories are optional.
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (values) => {
    setErrors({});
    setIsSubmitting(true);
    try {
      const db = getDatabase();
      const created = await createTask(db, values);
      if (created?.dueAtUtc) {
        setSavedTaskForPrompt(created);
      } else {
        router.back();
      }
    } catch (err) {
      if (err instanceof TaskValidationError) {
        setErrors(err.errors);
      } else {
        setErrors({
          form: err instanceof Error ? err.message : 'Unable to save task.',
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDismissPrompt = () => {
    setSavedTaskForPrompt(null);
    router.back();
  };

  const handleAddLinkedReminder = () => {
    const task = savedTaskForPrompt;
    setSavedTaskForPrompt(null);
    if (!task) {
      router.back();
      return;
    }
    router.replace({
      pathname: '/reminders/new',
      params: {
        taskId: task.id,
        title: task.title,
        dueAtUtc: task.dueAtUtc ?? '',
        categoryId: task.categoryId ?? '',
        priority: task.priority ?? '',
      },
    });
  };

  return (
    <>
      <TaskForm
        categories={categories}
        titleText="New task"
        submitLabel="Save"
        isSubmitting={isSubmitting}
        errors={errors}
        onSubmit={handleSubmit}
        onCancel={() => router.back()}
      />

      <Modal
        visible={Boolean(savedTaskForPrompt)}
        transparent
        animationType="fade"
        onRequestClose={handleDismissPrompt}
      >
        <View style={styles.backdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={handleDismissPrompt}
          />
          <Card
            tone="low"
            style={{ width: '90%', maxWidth: 400, gap: spacing.md }}
          >
            <View style={styles.modalHeader}>
              <View
                style={[
                  styles.iconCircle,
                  {
                    backgroundColor: colors.primaryContainer,
                    borderRadius: radii.pill,
                  },
                ]}
              >
                <AppIcon
                  name="add_alert"
                  size={22}
                  color={colors.onPrimaryContainer}
                />
              </View>
              <IconButton
                icon="close"
                size={34}
                accessibilityLabel="Close reminder prompt"
                onPress={handleDismissPrompt}
              />
            </View>

            <View style={{ gap: 4 }}>
              <Text style={typography.headlineMd}>
                Add a reminder for this task?
              </Text>
              <Text style={typography.bodySm}>
                Tasks don’t push notifications on their own. You can optionally
                create a linked reminder for this due date.
              </Text>
            </View>

            {savedTaskForPrompt ? (
              <View
                style={[
                  styles.taskPreview,
                  {
                    backgroundColor: colors.surfaceContainer,
                    borderColor: colors.outlineVariant,
                    borderRadius: radii.md,
                    padding: spacing.md,
                  },
                ]}
              >
                <Text style={typography.titleMd} numberOfLines={2}>
                  {savedTaskForPrompt.title}
                </Text>
                <View style={styles.dueRow}>
                  <AppIcon name="calendar" size={15} color={colors.primary} />
                  <Text style={[typography.monoSm, { color: colors.primary }]}>
                    {formatDueDateTime(savedTaskForPrompt.dueAtUtc)}
                  </Text>
                </View>
              </View>
            ) : null}

            <View style={styles.actions}>
              <Button
                label="Not now"
                variant="outlined"
                onPress={handleDismissPrompt}
                style={{ flex: 1 }}
              />
              <Button
                label="Add reminder"
                icon="notifications_active"
                variant="primary"
                onPress={handleAddLinkedReminder}
                style={{ flex: 1.3 }}
              />
            </View>
          </Card>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 14, 8, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconCircle: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskPreview: {
    borderWidth: 1,
    gap: 6,
  },
  dueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
});
