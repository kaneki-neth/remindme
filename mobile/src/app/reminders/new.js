import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ReminderForm } from '../../components/ReminderForm';
import { getDatabase } from '../../database/client';
import { OPEN_TASK_STATUSES } from '../../domain/tasks/constants';
import { createReminder, ValidationError } from '../../features/reminders/useCases';
import { listCategories } from '../../repositories/categoryRepository';
import { listTasks } from '../../repositories/taskRepository';

export default function NewReminderScreen() {
  const { taskId } = useLocalSearchParams();
  const initialTaskId = Array.isArray(taskId) ? taskId[0] : taskId ?? null;

  const [categories, setCategories] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const db = getDatabase();
        const [categoryRows, taskRows] = await Promise.all([
          listCategories(db),
          listTasks(db, { statuses: OPEN_TASK_STATUSES }),
        ]);
        if (active) {
          setCategories(categoryRows);
          setTasks(taskRows);
        }
      } catch {
        // Categories and tasks are optional; keep form usable even if lookup fails.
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
      await createReminder(db, values);
      router.back();
    } catch (err) {
      if (err instanceof ValidationError) {
        setErrors(err.errors);
      } else {
        setErrors({
          form: err instanceof Error ? err.message : 'Unable to save reminder.',
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ReminderForm
      initialValues={{ taskId: initialTaskId }}
      categories={categories}
      tasks={tasks}
      titleText="New reminder"
      submitLabel="Save"
      isSubmitting={isSubmitting}
      errors={errors}
      onSubmit={handleSubmit}
      onCancel={() => router.back()}
    />
  );
}
