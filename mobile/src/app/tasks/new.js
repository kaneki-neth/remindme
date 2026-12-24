import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { TaskForm } from '../../components/TaskForm';
import { getDatabase } from '../../database/client';
import { createTask, TaskValidationError } from '../../features/tasks/useCases';
import { listCategories } from '../../repositories/categoryRepository';

export default function NewTaskScreen() {
  const [categories, setCategories] = useState([]);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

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
      await createTask(db, values);
      router.back();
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

  return (
    <TaskForm
      categories={categories}
      submitLabel="Create Task"
      isSubmitting={isSubmitting}
      errors={errors}
      onSubmit={handleSubmit}
      onCancel={() => router.back()}
    />
  );
}
