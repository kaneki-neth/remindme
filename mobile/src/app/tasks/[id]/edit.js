import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { TaskForm } from '../../../components/TaskForm';
import { getDatabase } from '../../../database/client';
import { TaskValidationError, updateTask } from '../../../features/tasks/useCases';
import { listCategories } from '../../../repositories/categoryRepository';
import { getTaskById } from '../../../repositories/taskRepository';
import { colors, spacing } from '../../../theme';

export default function EditTaskScreen() {
  const { id } = useLocalSearchParams();
  const taskId = Array.isArray(id) ? id[0] : id;

  const [task, setTask] = useState(null);
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!taskId) {
        setLoadError('Invalid task ID.');
        setIsLoading(false);
        return;
      }

      try {
        const db = getDatabase();
        const [record, categoryRows] = await Promise.all([
          getTaskById(db, taskId),
          listCategories(db),
        ]);
        if (!active) {
          return;
        }
        if (!record) {
          setLoadError('Task not found.');
        } else {
          setTask(record);
          setCategories(categoryRows);
        }
      } catch (err) {
        if (active) {
          setLoadError(err instanceof Error ? err.message : 'Unable to load task.');
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [taskId]);

  const handleSubmit = async (values) => {
    setErrors({});
    setIsSubmitting(true);
    try {
      const db = getDatabase();
      await updateTask(db, taskId, values);
      router.back();
    } catch (err) {
      if (err instanceof TaskValidationError) {
        setErrors(err.errors);
      } else {
        setErrors({
          form: err instanceof Error ? err.message : 'Unable to update task.',
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (loadError || !task) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{loadError ?? 'Task not found.'}</Text>
      </View>
    );
  }

  return (
    <TaskForm
      initialValues={task}
      categories={categories}
      submitLabel="Save Changes"
      isSubmitting={isSubmitting}
      errors={errors}
      onSubmit={handleSubmit}
      onCancel={() => router.back()}
    />
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  errorText: {
    fontSize: 14,
    color: colors.danger,
  },
});
