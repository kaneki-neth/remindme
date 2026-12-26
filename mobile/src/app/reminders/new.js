import { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ReminderForm } from '../../components/ReminderForm';
import { getDatabase } from '../../database/client';
import { DEFAULT_CURRENCY_CODE } from '../../domain/currency';
import { OPEN_TASK_STATUSES } from '../../domain/tasks/constants';
import { createReminder, ValidationError } from '../../features/reminders/useCases';
import { getGlobalCurrencyPreference } from '../../features/settings/currency';
import { listCategories } from '../../repositories/categoryRepository';
import { listTasks } from '../../repositories/taskRepository';

function firstParam(val) {
  const resolved = Array.isArray(val) ? val[0] : val;
  return resolved && resolved.length > 0 ? resolved : null;
}

export default function NewReminderScreen() {
  const params = useLocalSearchParams();
  const initialTaskId = firstParam(params.taskId);
  const initialTitle = firstParam(params.title) ?? '';
  const initialDueAtUtc = firstParam(params.dueAtUtc);
  const initialCategoryId = firstParam(params.categoryId);
  const initialPriority = firstParam(params.priority);

  const [categories, setCategories] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [currencyCode, setCurrencyCode] = useState(DEFAULT_CURRENCY_CODE);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const db = getDatabase();
        const [categoryRows, taskRows, savedCurrency] = await Promise.all([
          listCategories(db),
          listTasks(db, { statuses: OPEN_TASK_STATUSES }),
          getGlobalCurrencyPreference(db),
        ]);
        if (active) {
          setCategories(categoryRows);
          setTasks(taskRows);
          setCurrencyCode(savedCurrency);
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
      initialValues={{
        taskId: initialTaskId,
        title: initialTitle,
        dueAtUtc: initialDueAtUtc,
        categoryId: initialCategoryId,
        priority: initialPriority ?? undefined,
      }}
      categories={categories}
      tasks={tasks}
      currencyCode={currencyCode}
      showTemplatePicker
      titleText="New reminder"
      submitLabel="Save"
      isSubmitting={isSubmitting}
      errors={errors}
      onSubmit={handleSubmit}
      onCancel={() => router.back()}
    />
  );
}
