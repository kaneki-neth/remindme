import { useState } from 'react';
import {
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  PRIORITY_OPTIONS,
  REMINDER_PRIORITIES,
} from '../domain/reminders/constants';
import { useTourScrollView } from '../features/onboarding/TourProvider';
import { useTheme } from '../theme';
import { formatShortDate, formatTimeOnly } from '../utils/datetime';
import { TourTarget } from './TourTarget';
import { AppIcon, Button, Card, Chip, ScreenHeader } from './ui';

export function TaskForm({
  initialValues = {},
  categories = [],
  titleText = 'New task',
  submitLabel = 'Save',
  isSubmitting = false,
  errors = {},
  onSubmit,
  onCancel,
}) {
  const { colors, typography, radii, spacing } = useTheme();
  const tourScroll = useTourScrollView('task-form-scroll');
  const [title, setTitle] = useState(initialValues.title ?? '');
  const [description, setDescription] = useState(initialValues.description ?? '');
  const [priority, setPriority] = useState(
    initialValues.priority ?? REMINDER_PRIORITIES.NORMAL
  );
  const [categoryId, setCategoryId] = useState(initialValues.categoryId ?? null);
  const [dueDate, setDueDate] = useState(
    initialValues.dueAtUtc ? new Date(initialValues.dueAtUtc) : null
  );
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

  const handlePickerChange = (_event, selectedDate) => {
    if (Platform.OS === 'android') {
      setPickerMode(null);
    }
    if (selectedDate) {
      setDueDate(selectedDate);
    }
  };

  const handleSubmit = () => {
    Keyboard.dismiss();
    onSubmit({
      title,
      description,
      priority,
      categoryId,
      dueAtUtc: dueDate ? dueDate.toISOString() : null,
    });
  };

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
      edges={['top', 'bottom']}
    >
      <ScreenHeader
        title={titleText}
        leftIcon="close"
        leftLabel="Close"
        onLeftPress={onCancel}
        bordered
        rightElement={
          <Button
            label={isSubmitting ? 'Saving…' : submitLabel}
            variant="primary"
            size="sm"
            disabled={isSubmitting}
            onPress={handleSubmit}
          />
        }
      />

      <ScrollView
        {...tourScroll}
        contentContainerStyle={{
          padding: spacing.lg,
          gap: spacing.lg,
          paddingBottom: spacing.section,
        }}
        keyboardShouldPersistTaps="handled"
      >
        {errors.form ? (
          <Card tone="error" bordered={false}>
            <Text style={[typography.bodySm, { color: colors.onErrorContainer }]}>
              {errors.form}
            </Text>
          </Card>
        ) : null}

        <TourTarget id="task-form-title">
          <Card tone="low" style={{ gap: spacing.md }}>
            <View style={{ gap: 6 }}>
              <Text style={typography.labelMd}>Title</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="What needs to be done?"
              placeholderTextColor={colors.onSurfaceVariant}
              maxLength={200}
              style={[
                typography.bodyLg,
                styles.input,
                {
                  backgroundColor: colors.surfaceContainer,
                  borderColor: errors.title
                    ? colors.error
                    : colors.outlineVariant,
                  color: colors.onSurface,
                  borderRadius: radii.md,
                },
              ]}
            />
            {errors.title ? (
              <Text style={[typography.bodySm, { color: colors.error }]}>
                {errors.title}
              </Text>
            ) : null}
          </View>

          <View style={{ gap: 6 }}>
            <Text style={typography.labelMd}>Description (optional)</Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="Notes or checklist context…"
              placeholderTextColor={colors.onSurfaceVariant}
              multiline
              textAlignVertical="top"
              maxLength={2000}
              style={[
                typography.bodyMd,
                styles.textArea,
                {
                  backgroundColor: colors.surfaceContainer,
                  borderColor: colors.outlineVariant,
                  color: colors.onSurface,
                  borderRadius: radii.md,
                },
              ]}
            />
          </View>
          </Card>
        </TourTarget>

        <Card tone="low" style={{ gap: spacing.md }}>
          <View style={styles.sectionRow}>
            <Text style={typography.titleMd}>Due date (optional)</Text>
            {dueDate ? (
              <Pressable onPress={() => setDueDate(null)} hitSlop={8}>
                <Text style={[typography.labelMd, { color: colors.error }]}>
                  Clear
                </Text>
              </Pressable>
            ) : null}
          </View>

          <View style={styles.dateRow}>
            <Pressable
              onPress={openDatePicker}
              style={[
                styles.dateTile,
                {
                  backgroundColor: colors.surfaceContainer,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.md,
                },
              ]}
            >
              <AppIcon name="calendar" size={18} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={typography.labelSm}>Date</Text>
                <Text style={[typography.monoSm, { color: colors.onSurface }]}>
                  {dueDate
                    ? `${formatShortDate(dueDate.toISOString())}, ${dueDate.getFullYear()}`
                    : 'Not set'}
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={openTimePicker}
              style={[
                styles.dateTile,
                {
                  backgroundColor: colors.surfaceContainer,
                  borderColor: colors.outlineVariant,
                  borderRadius: radii.md,
                },
              ]}
            >
              <AppIcon name="schedule" size={18} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={typography.labelSm}>Time</Text>
                <Text style={[typography.monoSm, { color: colors.onSurface }]}>
                  {dueDate ? formatTimeOnly(dueDate.toISOString()) : 'Not set'}
                </Text>
              </View>
            </Pressable>
          </View>

          {pickerMode ? (
            <DateTimePicker
              value={dueDate ?? new Date()}
              mode={pickerMode}
              onValueChange={handlePickerChange}
              onDismiss={() => setPickerMode(null)}
            />
          ) : null}
        </Card>

        <Card tone="low" style={{ gap: spacing.md }}>
          <View style={{ gap: spacing.sm }}>
            <Text style={typography.labelMd}>Priority</Text>
            <View style={styles.chipWrap}>
              {PRIORITY_OPTIONS.map((opt) => (
                <Chip
                  key={opt.value}
                  label={opt.label}
                  selected={priority === opt.value}
                  onPress={() => setPriority(opt.value)}
                />
              ))}
            </View>
          </View>

          {categories.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <Text style={typography.labelMd}>Category</Text>
              <View style={styles.chipWrap}>
                {categories.map((cat) => (
                  <Chip
                    key={cat.id}
                    label={cat.name}
                    tone="secondary"
                    selected={categoryId === cat.id}
                    onPress={() =>
                      setCategoryId((prev) => (prev === cat.id ? null : cat.id))
                    }
                  />
                ))}
              </View>
            </View>
          ) : null}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  input: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  textArea: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 84,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dateRow: {
    flexDirection: 'row',
    gap: 10,
  },
  dateTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    padding: 12,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
