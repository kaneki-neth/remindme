import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ReminderForm } from '../../../components/ReminderForm';
import { getDatabase } from '../../../database/client';
import { DEFAULT_CURRENCY_CODE } from '../../../domain/currency';
import { OPEN_TASK_STATUSES } from '../../../domain/tasks/constants';
import { updateReminder, ValidationError } from '../../../features/reminders/useCases';
import { getGlobalCurrencyPreference } from '../../../features/settings/currency';
import { listCategories } from '../../../repositories/categoryRepository';
import { getRecurrenceRuleForReminder } from '../../../repositories/recurrenceRuleRepository';
import { getReminderById } from '../../../repositories/reminderRepository';
import { getPrimaryScheduleForReminder } from '../../../repositories/scheduleRepository';
import { listTasks } from '../../../repositories/taskRepository';
import { colors, spacing } from '../../../theme';

export default function EditReminderScreen() {
  const { id } = useLocalSearchParams();
  const reminderId = Array.isArray(id) ? id[0] : id;

  const [reminder, setReminder] = useState(null);
  const [recurrence, setRecurrence] = useState(null);
  const [repeatConfig, setRepeatConfig] = useState(null);
  const [categories, setCategories] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [currencyCode, setCurrencyCode] = useState(DEFAULT_CURRENCY_CODE);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;

    (async () => {
      if (!reminderId) {
        setLoadError('Invalid reminder ID.');
        setIsLoading(false);
        return;
      }

      try {
        const db = getDatabase();
        const [record, categoryRows, taskRows, rule, schedule, savedCurrency] = await Promise.all([
          getReminderById(db, reminderId),
          listCategories(db),
          listTasks(db, { statuses: OPEN_TASK_STATUSES }),
          getRecurrenceRuleForReminder(db, reminderId),
          getPrimaryScheduleForReminder(db, reminderId),
          getGlobalCurrencyPreference(db),
        ]);
        if (!active) {
          return;
        }
        if (!record) {
          setLoadError('Reminder not found.');
        } else {
          setReminder(record);
          setRecurrence(rule);
          setRepeatConfig(schedule);
          setCategories(categoryRows);
          setTasks(taskRows);
          setCurrencyCode(savedCurrency);
        }
      } catch (err) {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : 'Unable to load reminder.'
          );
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
  }, [reminderId]);

  const handleSubmit = async (values) => {
    setErrors({});
    setIsSubmitting(true);
    try {
      const db = getDatabase();
      await updateReminder(db, reminderId, values);
      router.back();
    } catch (err) {
      if (err instanceof ValidationError) {
        setErrors(err.errors);
      } else {
        setErrors({
          form: err instanceof Error ? err.message : 'Unable to update reminder.',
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

  if (loadError || !reminder) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>{loadError ?? 'Reminder not found.'}</Text>
      </View>
    );
  }

  return (
    <ReminderForm
      initialValues={{
        ...reminder,
        recurrence,
        repeatConfig,
      }}
      categories={categories}
      tasks={tasks}
      currencyCode={currencyCode}
      titleText="Edit reminder"
      submitLabel="Save"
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
