import { useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { PRIORITY_OPTIONS, REMINDER_PRIORITIES } from '../domain/reminders/constants';
import { colors, radii, spacing, typography } from '../theme';
import { formatDueDateTime } from '../utils/datetime';

export function ReminderForm({
  initialValues = {},
  categories = [],
  submitLabel = 'Save Reminder',
  isSubmitting = false,
  errors = {},
  onSubmit,
  onCancel,
}) {
  const [title, setTitle] = useState(initialValues.title ?? '');
  const [description, setDescription] = useState(initialValues.description ?? '');
  const [priority, setPriority] = useState(
    initialValues.priority ?? REMINDER_PRIORITIES.NORMAL
  );
  const [categoryId, setCategoryId] = useState(initialValues.categoryId ?? null);
  const [dueDate, setDueDate] = useState(
    initialValues.dueAtUtc ? new Date(initialValues.dueAtUtc) : null
  );

  // Android uses separate modal pickers for date and time; iOS renders inline/compact.
  const [pickerMode, setPickerMode] = useState(null);

  const openDatePicker = () => {
    if (!dueDate) {
      const nextHour = new Date();
      nextHour.setMinutes(0, 0, 0);
      nextHour.setHours(nextHour.getHours() + 1);
      setDueDate(nextHour);
    }
    setPickerMode(Platform.OS === 'ios' ? 'datetime' : 'date');
  };

  const openTimePicker = () => {
    if (!dueDate) {
      setDueDate(new Date());
    }
    setPickerMode('time');
  };

  const handlePickerChange = (event, selectedDate) => {
    if (Platform.OS === 'android') {
      setPickerMode(null);
      if (event.type === 'dismissed' || !selectedDate) {
        return;
      }
      setDueDate(selectedDate);
      return;
    }

    if (selectedDate) {
      setDueDate(selectedDate);
    }
  };

  const handleSubmit = () => {
    onSubmit({
      title,
      description,
      priority,
      categoryId,
      dueAtUtc: dueDate ? dueDate.toISOString() : null,
    });
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.field}>
        <Text style={styles.label}>Title *</Text>
        <TextInput
          style={[styles.input, errors.title && styles.inputError]}
          value={title}
          onChangeText={setTitle}
          placeholder="What do you need to remember?"
          placeholderTextColor={colors.textMuted}
          maxLength={200}
        />
        {errors.title ? <Text style={styles.errorText}>{errors.title}</Text> : null}
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Description</Text>
        <TextInput
          style={[styles.input, styles.textArea, errors.description && styles.inputError]}
          value={description}
          onChangeText={setDescription}
          placeholder="Optional notes or details"
          placeholderTextColor={colors.textMuted}
          multiline
          textAlignVertical="top"
          maxLength={2000}
        />
        {errors.description ? (
          <Text style={styles.errorText}>{errors.description}</Text>
        ) : null}
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Priority</Text>
        <View style={styles.chipRow}>
          {PRIORITY_OPTIONS.map((option) => {
            const selected = priority === option.value;
            return (
              <Pressable
                key={option.value}
                style={[styles.chip, selected && styles.chipSelected]}
                onPress={() => setPriority(option.value)}
              >
                <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {errors.priority ? <Text style={styles.errorText}>{errors.priority}</Text> : null}
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Category</Text>
        <View style={styles.chipRow}>
          <Pressable
            style={[styles.chip, categoryId === null && styles.chipSelected]}
            onPress={() => setCategoryId(null)}
          >
            <Text style={[styles.chipText, categoryId === null && styles.chipTextSelected]}>
              None
            </Text>
          </Pressable>
          {categories.map((category) => {
            const selected = categoryId === category.id;
            return (
              <Pressable
                key={category.id}
                style={[styles.chip, selected && styles.chipSelected]}
                onPress={() => setCategoryId(category.id)}
              >
                <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                  {category.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Due date & time (optional)</Text>
        <View style={styles.dueBox}>
          <Text style={styles.dueValue}>
            {dueDate ? formatDueDateTime(dueDate.toISOString()) : 'No due date set'}
          </Text>
          <View style={styles.dueActions}>
            <Pressable style={styles.secondaryButton} onPress={openDatePicker}>
              <Text style={styles.secondaryButtonText}>
                {dueDate
                  ? Platform.OS === 'ios'
                    ? 'Change Date & Time'
                    : 'Set Date'
                  : 'Add Due Date'}
              </Text>
            </Pressable>
            {dueDate && Platform.OS === 'android' ? (
              <Pressable style={styles.secondaryButton} onPress={openTimePicker}>
                <Text style={styles.secondaryButtonText}>Set Time</Text>
              </Pressable>
            ) : null}
            {dueDate ? (
              <Pressable
                style={styles.clearButton}
                onPress={() => {
                  setDueDate(null);
                  setPickerMode(null);
                }}
              >
                <Text style={styles.clearButtonText}>Clear</Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {pickerMode && dueDate ? (
          <View style={styles.pickerContainer}>
            <DateTimePicker
              value={dueDate}
              mode={pickerMode}
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={handlePickerChange}
            />
            {Platform.OS === 'ios' ? (
              <Pressable
                style={styles.secondaryButton}
                onPress={() => setPickerMode(null)}
              >
                <Text style={styles.secondaryButtonText}>Done</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {errors.dueAtUtc ? <Text style={styles.errorText}>{errors.dueAtUtc}</Text> : null}
      </View>

      {errors.form ? <Text style={styles.errorText}>{errors.form}</Text> : null}

      <View style={styles.footer}>
        {onCancel ? (
          <Pressable style={styles.cancelButton} onPress={onCancel} disabled={isSubmitting}>
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </Pressable>
        ) : null}
        <Pressable
          style={[styles.submitButton, isSubmitting && styles.disabledButton]}
          onPress={handleSubmit}
          disabled={isSubmitting}
        >
          <Text style={styles.submitButtonText}>
            {isSubmitting ? 'Saving…' : submitLabel}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  field: {
    gap: spacing.xs + 2,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    fontSize: 15,
    color: colors.textPrimary,
  },
  textArea: {
    minHeight: 96,
  },
  inputError: {
    borderColor: colors.danger,
  },
  errorText: {
    fontSize: 13,
    color: colors.danger,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 4,
  },
  chipSelected: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  chipText: {
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  chipTextSelected: {
    color: colors.primary,
    fontWeight: '600',
  },
  dueBox: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    padding: spacing.md,
    gap: spacing.sm,
  },
  dueValue: {
    ...typography.body,
    color: colors.textPrimary,
  },
  dueActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  secondaryButton: {
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 4,
    borderRadius: radii.sm,
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  clearButton: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 4,
  },
  clearButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.danger,
  },
  pickerContainer: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    padding: spacing.sm,
    alignItems: 'flex-start',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  cancelButton: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    borderRadius: radii.sm,
  },
  cancelButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  submitButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 4,
    borderRadius: radii.sm,
  },
  disabledButton: {
    opacity: 0.6,
  },
  submitButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
