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
import {
  COMPLETION_UNIT_OPTIONS,
  FIXED_FREQUENCY_OPTIONS,
  INTERVAL_UNITS,
  RECURRENCE_FREQUENCIES,
  RECURRENCE_MODE_OPTIONS,
  RECURRENCE_MODES,
  REPEAT_END_CONDITION_OPTIONS,
  REPEAT_END_CONDITIONS,
  REPEAT_INTERVAL_PRESETS,
  WEEKDAY_OPTIONS,
} from '../domain/recurrence/constants';
import { PRIORITY_OPTIONS, REMINDER_PRIORITIES } from '../domain/reminders/constants';
import { colors, radii, spacing, typography } from '../theme';
import { formatDueDateTime } from '../utils/datetime';

export function ReminderForm({
  initialValues = {},
  categories = [],
  tasks = [],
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
  const [taskId, setTaskId] = useState(initialValues.taskId ?? null);
  const [dueDate, setDueDate] = useState(
    initialValues.dueAtUtc ? new Date(initialValues.dueAtUtc) : null
  );

  // Recurrence state
  const initialRecurrence = initialValues.recurrence ?? null;
  const [recurrenceMode, setRecurrenceMode] = useState(
    initialRecurrence?.mode ?? 'none'
  );
  const [recurrenceFrequency, setRecurrenceFrequency] = useState(
    initialRecurrence?.frequency &&
      initialRecurrence.frequency !== RECURRENCE_FREQUENCIES.INTERVAL
      ? initialRecurrence.frequency
      : RECURRENCE_FREQUENCIES.DAILY
  );
  const [recurrenceInterval, setRecurrenceInterval] = useState(
    String(initialRecurrence?.intervalValue ?? 1)
  );
  const [recurrenceUnit, setRecurrenceUnit] = useState(
    initialRecurrence?.intervalUnit ?? INTERVAL_UNITS.DAYS
  );
  const [recurrenceWeekdays, setRecurrenceWeekdays] = useState(
    Array.isArray(initialRecurrence?.weekdays) ? initialRecurrence.weekdays : []
  );
  const [recurrenceMaxOccurrences, setRecurrenceMaxOccurrences] = useState(
    initialRecurrence?.maxOccurrences ? String(initialRecurrence.maxOccurrences) : ''
  );

  // Repeat-until notification state
  const initialRepeat = initialValues.repeatConfig ?? null;
  const [repeatEndCondition, setRepeatEndCondition] = useState(
    initialRepeat?.endCondition ?? REPEAT_END_CONDITIONS.NONE
  );
  const [repeatIntervalValue, setRepeatIntervalValue] = useState(
    initialRepeat?.intervalValue ?? 15
  );
  const [repeatIntervalUnit, setRepeatIntervalUnit] = useState(
    initialRepeat?.intervalUnit ?? INTERVAL_UNITS.MINUTES
  );
  const [repeatMaxCount, setRepeatMaxCount] = useState(
    String(initialRepeat?.maxOccurrences ?? 3)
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

  const handleValueChange = (_event, selectedDate) => {
    if (Platform.OS === 'android') {
      setPickerMode(null);
    }
    if (selectedDate) {
      setDueDate(selectedDate);
    }
  };

  const handleDismiss = () => {
    setPickerMode(null);
  };

  const toggleWeekday = (dayValue) => {
    setRecurrenceWeekdays((prev) =>
      prev.includes(dayValue)
        ? prev.filter((d) => d !== dayValue)
        : [...prev, dayValue].sort((a, b) => a - b)
    );
  };

  const handleSubmit = () => {
    const recurrence =
      recurrenceMode === 'none'
        ? null
        : recurrenceMode === RECURRENCE_MODES.FIXED_SCHEDULE
          ? {
              mode: RECURRENCE_MODES.FIXED_SCHEDULE,
              frequency: recurrenceFrequency,
              intervalValue: recurrenceInterval,
              weekdays: recurrenceWeekdays,
              maxOccurrences: recurrenceMaxOccurrences.trim() || null,
            }
          : {
              mode: RECURRENCE_MODES.COMPLETION_BASED,
              intervalValue: recurrenceInterval,
              intervalUnit: recurrenceUnit,
              maxOccurrences: recurrenceMaxOccurrences.trim() || null,
            };

    const repeatConfig =
      repeatEndCondition === REPEAT_END_CONDITIONS.NONE
        ? { endCondition: REPEAT_END_CONDITIONS.NONE }
        : {
            endCondition: repeatEndCondition,
            intervalValue: repeatIntervalValue,
            intervalUnit: repeatIntervalUnit,
            maxOccurrences:
              repeatEndCondition === REPEAT_END_CONDITIONS.MAX_COUNT
                ? repeatMaxCount.trim()
                : null,
          };

    onSubmit({
      title,
      description,
      priority,
      categoryId,
      taskId,
      dueAtUtc: dueDate ? dueDate.toISOString() : null,
      recurrence,
      repeatConfig,
    });
  };

  const selectedRepeatOption = REPEAT_END_CONDITION_OPTIONS.find(
    (o) => o.value === repeatEndCondition
  );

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

      {tasks.length > 0 ? (
        <View style={styles.field}>
          <Text style={styles.label}>Linked Task (optional)</Text>
          <View style={styles.chipRow}>
            <Pressable
              style={[styles.chip, taskId === null && styles.chipSelected]}
              onPress={() => setTaskId(null)}
            >
              <Text style={[styles.chipText, taskId === null && styles.chipTextSelected]}>
                None
              </Text>
            </Pressable>
            {tasks.map((task) => {
              const selected = taskId === task.id;
              return (
                <Pressable
                  key={task.id}
                  style={[styles.chip, selected && styles.chipSelected]}
                  onPress={() => setTaskId(task.id)}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                    {task.title}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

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
              onValueChange={handleValueChange}
              onDismiss={handleDismiss}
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

      <View style={styles.field}>
        <Text style={styles.label}>Recurrence</Text>
        <View style={styles.chipRow}>
          {RECURRENCE_MODE_OPTIONS.map((option) => {
            const selected = recurrenceMode === option.value;
            return (
              <Pressable
                key={option.value}
                style={[styles.chip, selected && styles.chipSelected]}
                onPress={() => setRecurrenceMode(option.value)}
              >
                <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {recurrenceMode === RECURRENCE_MODES.FIXED_SCHEDULE ? (
          <View style={styles.subCard}>
            <Text style={styles.subLabel}>Frequency</Text>
            <View style={styles.chipRow}>
              {FIXED_FREQUENCY_OPTIONS.map((option) => {
                const selected = recurrenceFrequency === option.value;
                return (
                  <Pressable
                    key={option.value}
                    style={[styles.chip, selected && styles.chipSelected]}
                    onPress={() => setRecurrenceFrequency(option.value)}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {recurrenceFrequency === RECURRENCE_FREQUENCIES.WEEKLY ? (
              <View style={styles.subField}>
                <Text style={styles.subLabel}>Weekdays</Text>
                <View style={styles.chipRow}>
                  {WEEKDAY_OPTIONS.map((day) => {
                    const selected = recurrenceWeekdays.includes(day.value);
                    return (
                      <Pressable
                        key={day.value}
                        style={[styles.smallChip, selected && styles.chipSelected]}
                        onPress={() => toggleWeekday(day.value)}
                      >
                        <Text
                          style={[
                            styles.smallChipText,
                            selected && styles.chipTextSelected,
                          ]}
                        >
                          {day.shortLabel}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <View style={styles.inlineRow}>
              <View style={styles.inlineField}>
                <Text style={styles.subLabel}>Every (interval)</Text>
                <TextInput
                  style={styles.input}
                  value={recurrenceInterval}
                  onChangeText={setRecurrenceInterval}
                  keyboardType="number-pad"
                  placeholder="1"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
              <View style={styles.inlineField}>
                <Text style={styles.subLabel}>Max occurrences (optional)</Text>
                <TextInput
                  style={styles.input}
                  value={recurrenceMaxOccurrences}
                  onChangeText={setRecurrenceMaxOccurrences}
                  keyboardType="number-pad"
                  placeholder="Unlimited"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
            </View>
          </View>
        ) : null}

        {recurrenceMode === RECURRENCE_MODES.COMPLETION_BASED ? (
          <View style={styles.subCard}>
            <Text style={styles.helperText}>
              Schedules the next occurrence after you complete the current one.
            </Text>
            <View style={styles.inlineRow}>
              <View style={styles.inlineField}>
                <Text style={styles.subLabel}>Repeat every</Text>
                <TextInput
                  style={styles.input}
                  value={recurrenceInterval}
                  onChangeText={setRecurrenceInterval}
                  keyboardType="number-pad"
                  placeholder="7"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
              <View style={styles.inlineField}>
                <Text style={styles.subLabel}>Max occurrences (optional)</Text>
                <TextInput
                  style={styles.input}
                  value={recurrenceMaxOccurrences}
                  onChangeText={setRecurrenceMaxOccurrences}
                  keyboardType="number-pad"
                  placeholder="Unlimited"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
            </View>
            <View style={styles.chipRow}>
              {COMPLETION_UNIT_OPTIONS.map((unit) => {
                const selected = recurrenceUnit === unit.value;
                return (
                  <Pressable
                    key={unit.value}
                    style={[styles.chip, selected && styles.chipSelected]}
                    onPress={() => setRecurrenceUnit(unit.value)}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                      {unit.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {errors.recurrence ? (
          <Text style={styles.errorText}>{errors.recurrence}</Text>
        ) : null}
        {errors.recurrenceInterval ? (
          <Text style={styles.errorText}>{errors.recurrenceInterval}</Text>
        ) : null}
        {errors.recurrenceMaxOccurrences ? (
          <Text style={styles.errorText}>{errors.recurrenceMaxOccurrences}</Text>
        ) : null}
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Repeat Notifications</Text>
        <View style={styles.chipRow}>
          {REPEAT_END_CONDITION_OPTIONS.map((option) => {
            const selected = repeatEndCondition === option.value;
            return (
              <Pressable
                key={option.value}
                style={[styles.chip, selected && styles.chipSelected]}
                onPress={() => setRepeatEndCondition(option.value)}
              >
                <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {selectedRepeatOption ? (
          <Text style={styles.helperText}>{selectedRepeatOption.explanation}</Text>
        ) : null}

        {repeatEndCondition !== REPEAT_END_CONDITIONS.NONE ? (
          <View style={styles.subCard}>
            <Text style={styles.subLabel}>Repeat interval</Text>
            <View style={styles.chipRow}>
              {REPEAT_INTERVAL_PRESETS.map((preset) => {
                const selected =
                  repeatIntervalValue === preset.value &&
                  repeatIntervalUnit === preset.unit;
                return (
                  <Pressable
                    key={preset.label}
                    style={[styles.smallChip, selected && styles.chipSelected]}
                    onPress={() => {
                      setRepeatIntervalValue(preset.value);
                      setRepeatIntervalUnit(preset.unit);
                    }}
                  >
                    <Text
                      style={[
                        styles.smallChipText,
                        selected && styles.chipTextSelected,
                      ]}
                    >
                      {preset.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {repeatEndCondition === REPEAT_END_CONDITIONS.MAX_COUNT ? (
              <View style={styles.subField}>
                <Text style={styles.subLabel}>Maximum alerts</Text>
                <TextInput
                  style={styles.input}
                  value={repeatMaxCount}
                  onChangeText={setRepeatMaxCount}
                  keyboardType="number-pad"
                  placeholder="3"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
            ) : null}
          </View>
        ) : null}

        {errors.repeatConfig ? (
          <Text style={styles.errorText}>{errors.repeatConfig}</Text>
        ) : null}
        {errors.repeatInterval ? (
          <Text style={styles.errorText}>{errors.repeatInterval}</Text>
        ) : null}
        {errors.repeatMaxCount ? (
          <Text style={styles.errorText}>{errors.repeatMaxCount}</Text>
        ) : null}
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
  subCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    padding: spacing.md,
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  subField: {
    gap: spacing.xs,
  },
  subLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  helperText: {
    ...typography.caption,
  },
  inlineRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  inlineField: {
    flex: 1,
    gap: spacing.xs,
  },
  smallChip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.xs + 2,
  },
  smallChipText: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '500',
  },
});
