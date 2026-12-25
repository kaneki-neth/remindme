import { useMemo, useState } from 'react';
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
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatRepeatSummary } from '../domain/notifications/repeatPlanner';
import { formatRecurrenceSummary } from '../domain/recurrence/calculator';
import { REPEAT_END_CONDITIONS } from '../domain/recurrence/constants';
import {
  PRIORITY_OPTIONS,
  REMINDER_PRIORITIES,
} from '../domain/reminders/constants';
import { useTourScrollView } from '../features/onboarding/TourProvider';
import { useTheme } from '../theme';
import { formatShortDate, formatTimeOnly } from '../utils/datetime';
import { NotificationRulesModal } from './NotificationRulesModal';
import { RecurrenceModal } from './RecurrenceModal';
import { TourTarget } from './TourTarget';
import { AppIcon, Button, Card, Chip, ScreenHeader } from './ui';

export function ReminderForm({
  initialValues = {},
  categories = [],
  tasks = [],
  titleText = 'New reminder',
  submitLabel = 'Save',
  isSubmitting = false,
  errors = {},
  onSubmit,
  onCancel,
}) {
  const { colors, typography, radii, spacing } = useTheme();
  const tourScroll = useTourScrollView('reminder-form-scroll');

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
  const [recurrence, setRecurrence] = useState(initialValues.recurrence ?? null);
  const [repeatConfig, setRepeatConfig] = useState(
    initialValues.repeatConfig ?? { endCondition: REPEAT_END_CONDITIONS.NONE }
  );

  const [pickerMode, setPickerMode] = useState(null);
  const [showNotifModal, setShowNotifModal] = useState(false);
  const [showRecurrenceModal, setShowRecurrenceModal] = useState(false);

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
      const nextHour = new Date();
      nextHour.setMinutes(0, 0, 0);
      nextHour.setHours(nextHour.getHours() + 1);
      setDueDate(nextHour);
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

  const notificationSummary = useMemo(() => {
    if (
      !repeatConfig ||
      repeatConfig.endCondition === REPEAT_END_CONDITIONS.NONE
    ) {
      return 'Alert at due time';
    }
    return formatRepeatSummary(repeatConfig) || 'Interval repeating';
  }, [repeatConfig]);

  const recurrenceSummary = useMemo(() => {
    if (!recurrence) {
      return 'Does not repeat';
    }
    return formatRecurrenceSummary(recurrence);
  }, [recurrence]);

  const handleSubmit = () => {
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
          <TourTarget id="reminder-form-save">
            <Button
              label={isSubmitting ? 'Saving…' : submitLabel}
              variant="primary"
              size="sm"
              disabled={isSubmitting}
              onPress={handleSubmit}
            />
          </TourTarget>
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

        <Card tone="low" style={{ gap: spacing.md }}>
          <TourTarget id="reminder-form-title">
            <View style={{ gap: 6 }}>
              <Text style={typography.labelMd}>Title</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="What do you need to remember?"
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
          </TourTarget>

          <TourTarget id="reminder-form-description">
            <View style={{ gap: 6 }}>
              <Text style={typography.labelMd}>Description (optional)</Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="Add notes, portal links, or context…"
                placeholderTextColor={colors.onSurfaceVariant}
                multiline
                textAlignVertical="top"
                maxLength={2000}
                style={[
                  typography.bodyMd,
                  styles.textArea,
                  {
                    backgroundColor: colors.surfaceContainer,
                    borderColor: errors.description
                      ? colors.error
                      : colors.outlineVariant,
                    color: colors.onSurface,
                    borderRadius: radii.md,
                  },
                ]}
              />
            </View>
          </TourTarget>
        </Card>

        <TourTarget id="reminder-form-datetime">
          <Card tone="low" style={{ gap: spacing.md }}>
          <View style={styles.sectionTitleRow}>
            <Text style={typography.titleMd}>Schedule</Text>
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
              <AppIcon
                name="calendar"
                size={18}
                color={colors.primary}
              />
              <View style={{ flex: 1 }}>
                <Text style={typography.labelSm}>Date</Text>
                <Text
                  style={[
                    typography.monoSm,
                    { color: colors.onSurface, marginTop: 2 },
                  ]}
                  numberOfLines={1}
                >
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
                <Text
                  style={[
                    typography.monoSm,
                    { color: colors.onSurface, marginTop: 2 },
                  ]}
                  numberOfLines={1}
                >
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
          {errors.dueAtUtc ? (
            <Text style={[typography.bodySm, { color: colors.error }]}>
              {errors.dueAtUtc}
            </Text>
          ) : null}
          </Card>
        </TourTarget>

        <TourTarget id="reminder-form-meta">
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
            <>
              <View
                style={[
                  styles.divider,
                  { backgroundColor: colors.outlineVariant },
                ]}
              />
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
            </>
          ) : null}

          {tasks.length > 0 ? (
            <>
              <View
                style={[
                  styles.divider,
                  { backgroundColor: colors.outlineVariant },
                ]}
              />
              <View style={{ gap: spacing.sm }}>
                <Text style={typography.labelMd}>Link to task (optional)</Text>
                <View style={styles.chipWrap}>
                  {tasks.map((t) => (
                    <Chip
                      key={t.id}
                      label={t.title}
                      tone="secondary"
                      selected={taskId === t.id}
                      onPress={() =>
                        setTaskId((prev) => (prev === t.id ? null : t.id))
                      }
                    />
                  ))}
                </View>
              </View>
            </>
          ) : null}
          </Card>
        </TourTarget>

        <View style={{ gap: spacing.sm }}>
          <Text style={typography.labelMd}>Advanced rules</Text>

          <TourTarget id="reminder-form-notifications">
            <Card
              tone="low"
              onPress={() => setShowNotifModal(true)}
              style={styles.navCard}
            >
              <View
                style={[
                  styles.navIconWrap,
                  {
                    backgroundColor: colors.primaryContainer,
                    borderRadius: radii.pill,
                  },
                ]}
              >
                <AppIcon
                  name="notifications_active"
                  size={20}
                  color={colors.onPrimaryContainer}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={typography.titleMd}>Notification schedule</Text>
                <Text style={[typography.bodySm, { marginTop: 2 }]} numberOfLines={2}>
                  {notificationSummary}
                </Text>
              </View>
              <AppIcon
                name="chevron_right"
                size={22}
                color={colors.onSurfaceVariant}
              />
            </Card>
          </TourTarget>

          <TourTarget id="reminder-form-recurrence">
            <Card
              tone="low"
              onPress={() => setShowRecurrenceModal(true)}
              style={styles.navCard}
            >
              <View
                style={[
                  styles.navIconWrap,
                  {
                    backgroundColor: colors.secondaryContainer,
                    borderRadius: radii.pill,
                  },
                ]}
              >
                <AppIcon
                  name="repeat"
                  size={20}
                  color={colors.onSecondaryContainer}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={typography.titleMd}>Recurrence</Text>
                <Text style={[typography.bodySm, { marginTop: 2 }]} numberOfLines={2}>
                  {recurrenceSummary}
                </Text>
              </View>
              <AppIcon
                name="chevron_right"
                size={22}
                color={colors.onSurfaceVariant}
              />
            </Card>
          </TourTarget>
        </View>
      </ScrollView>

      <NotificationRulesModal
        visible={showNotifModal}
        initialRepeatConfig={repeatConfig}
        onClose={() => setShowNotifModal(false)}
        onApply={setRepeatConfig}
      />

      <RecurrenceModal
        visible={showRecurrenceModal}
        initialRecurrence={recurrence}
        dueDate={dueDate}
        onClose={() => setShowRecurrenceModal(false)}
        onApply={setRecurrence}
      />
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
  sectionTitleRow: {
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
  divider: {
    height: 1,
    opacity: 0.5,
  },
  navCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  navIconWrap: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
