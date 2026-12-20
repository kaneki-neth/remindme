import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { ReminderForm } from '../../components/ReminderForm';
import { getDatabase } from '../../database/client';
import { createReminder, ValidationError } from '../../features/reminders/useCases';
import { listCategories } from '../../repositories/categoryRepository';

export default function NewReminderScreen() {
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
        // Categories are optional; keep form usable even if category lookup fails.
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
      categories={categories}
      submitLabel="Create Reminder"
      isSubmitting={isSubmitting}
      errors={errors}
      onSubmit={handleSubmit}
      onCancel={() => router.back()}
    />
  );
}
