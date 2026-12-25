import { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatRepeatSummary } from '../domain/notifications/repeatPlanner';
import { formatRecurrenceSummary } from '../domain/recurrence/calculator';
import {
  COMPLETION_UNIT_OPTIONS,
  FIXED_FREQUENCY_OPTIONS,
  INTERVAL_UNITS,
  RECURRENCE_FREQUENCIES,
  RECURRENCE_MODES,
  REPEAT_END_CONDITION_OPTIONS,
  REPEAT_END_CONDITIONS,
  REPEAT_INTERVAL_PRESETS,
  WEEKDAY_OPTIONS,
} from '../domain/recurrence/constants';
import { useTheme } from '../theme';
import { formatTimeOnly } from '../utils/datetime';
import {
  AppIcon,
  Badge,
  Button,
  Card,
  Chip,
  IconButton,
  ScreenHeader,
  SegmentedControl,
  ToggleRow,
} from './ui';

const RECURRENCE_MODE_OPTIONS = [
  { value: 'none', label: 'One-time' },
  { value: RECURRENCE_MODES.FIXED_SCHEDULE, label: 'Fixed' },
  { value: RECURRENCE_MODES.COMPLETION_BASED, label: 'After done' },
];

export function formatCombinedScheduleRulesSummary(recurrence, repeatConfig) {
  const recurrenceText = recurrence
    ? formatRecurrenceSummary(recurrence)
    : 'One-time';
  const hasFollowUp =
    repeatConfig &&
    repeatConfig.endCondition &&
    repeatConfig.endCondition !== REPEAT_END_CONDITIONS.NONE;
  const alertText = hasFollowUp
    ? formatRepeatSummary(repeatConfig) || 'Follow-up alerts on'
    : 'Alerts once';
  return `${recurrenceText} · ${alertText}`;
}

export function RepeatAndAlertsModal({
  visible,
  initialRecurrence,
  initialRepeatConfig,
  dueDate,
  onClose,
  onApply,
}) {
  const { colors, typography, radii, spacing } = useTheme();

  // Recurrence state
  const [mode, setMode] = useState(initialRecurrence?.mode ?? 'none');
  const [frequency, setFrequency] = useState(
    initialRecurrence?.frequency &&
      initialRecurrence.frequency !== RECURRENCE_FREQUENCIES.INTERVAL
      ? initialRecurrence.frequency
      : RECURRENCE_FREQUENCIES.WEEKLY
  );
  const [recurrenceInterval, setRecurrenceInterval] = useState(
    Number(initialRecurrence?.intervalValue) || 1
  );
  const [recurrenceUnit, setRecurrenceUnit] = useState(
    initialRecurrence?.intervalUnit ?? INTERVAL_UNITS.DAYS
  );
  const [weekdays, setWeekdays] = useState(
    Array.isArray(initialRecurrence?.weekdays) ? initialRecurrence.weekdays : []
  );

  // Follow-up repeat alert state (independent of recurrence)
  const [followUpEnabled, setFollowUpEnabled] = useState(
    (initialRepeatConfig?.endCondition ?? REPEAT_END_CONDITIONS.NONE) !==
      REPEAT_END_CONDITIONS.NONE
  );
  const [endCondition, setEndCondition] = useState(
    initialRepeatConfig?.endCondition &&
      initialRepeatConfig.endCondition !== REPEAT_END_CONDITIONS.NONE
      ? initialRepeatConfig.endCondition
      : REPEAT_END_CONDITIONS.ACKNOWLEDGED
  );
  const [alertIntervalValue, setAlertIntervalValue] = useState(
    initialRepeatConfig?.intervalValue ?? 15
  );
  const [alertIntervalUnit, setAlertIntervalUnit] = useState(
    initialRepeatConfig?.intervalUnit ?? INTERVAL_UNITS.MINUTES
  );
  const [maxOccurrences, setMaxOccurrences] = useState(
    String(initialRepeatConfig?.maxOccurrences ?? 8)
  );

  useEffect(() => {
    if (!visible) {
      return;
    }
    setMode(initialRecurrence?.mode ?? 'none');
    setFrequency(
      initialRecurrence?.frequency &&
        initialRecurrence.frequency !== RECURRENCE_FREQUENCIES.INTERVAL
        ? initialRecurrence.frequency
        : RECURRENCE_FREQUENCIES.WEEKLY
    );
    setRecurrenceInterval(Number(initialRecurrence?.intervalValue) || 1);
    setRecurrenceUnit(initialRecurrence?.intervalUnit ?? INTERVAL_UNITS.DAYS);
    setWeekdays(
      Array.isArray(initialRecurrence?.weekdays)
        ? initialRecurrence.weekdays
        : []
    );

    const enabled =
      (initialRepeatConfig?.endCondition ?? REPEAT_END_CONDITIONS.NONE) !==
      REPEAT_END_CONDITIONS.NONE;
    setFollowUpEnabled(enabled);
    setEndCondition(
      enabled
        ? initialRepeatConfig.endCondition
        : REPEAT_END_CONDITIONS.ACKNOWLEDGED
    );
    setAlertIntervalValue(initialRepeatConfig?.intervalValue ?? 15);
    setAlertIntervalUnit(
      initialRepeatConfig?.intervalUnit ?? INTERVAL_UNITS.MINUTES
    );
    setMaxOccurrences(String(initialRepeatConfig?.maxOccurrences ?? 8));
  }, [visible, initialRecurrence, initialRepeatConfig]);

  const toggleWeekday = (day) => {
    setWeekdays((prev) =>
      prev.includes(day)
        ? prev.filter((d) => d !== day)
        : [...prev, day].sort((a, b) => a - b)
    );
  };

  const draftRecurrence = useMemo(() => {
    if (mode === 'none') {
      return null;
    }
    if (mode === RECURRENCE_MODES.FIXED_SCHEDULE) {
      return {
        mode: RECURRENCE_MODES.FIXED_SCHEDULE,
        frequency,
        intervalValue: recurrenceInterval,
        weekdays: frequency === RECURRENCE_FREQUENCIES.WEEKLY ? weekdays : [],
      };
    }
    return {
      mode: RECURRENCE_MODES.COMPLETION_BASED,
      frequency: RECURRENCE_FREQUENCIES.INTERVAL,
      intervalValue: recurrenceInterval,
      intervalUnit: recurrenceUnit,
    };
  }, [mode, frequency, recurrenceInterval, recurrenceUnit, weekdays]);

  const draftRepeatConfig = useMemo(() => {
    if (!followUpEnabled) {
      return { endCondition: REPEAT_END_CONDITIONS.NONE };
    }
    return {
      endCondition,
      intervalValue: alertIntervalValue,
      intervalUnit: alertIntervalUnit,
      maxOccurrences:
        endCondition === REPEAT_END_CONDITIONS.MAX_COUNT
          ? Number.parseInt(maxOccurrences, 10) || 3
          : null,
    };
  }, [
    followUpEnabled,
    endCondition,
    alertIntervalValue,
    alertIntervalUnit,
    maxOccurrences,
  ]);

  const unitLabel = useMemo(() => {
    if (mode === RECURRENCE_MODES.COMPLETION_BASED) {
      const found = COMPLETION_UNIT_OPTIONS.find(
        (u) => u.value === recurrenceUnit
      );
      return found ? found.label.toLowerCase() : recurrenceUnit;
    }
    const singular =
      {
        [RECURRENCE_FREQUENCIES.DAILY]: 'day',
        [RECURRENCE_FREQUENCIES.WEEKLY]: 'week',
        [RECURRENCE_FREQUENCIES.MONTHLY]: 'month',
        [RECURRENCE_FREQUENCIES.YEARLY]: 'year',
      }[frequency] ?? 'day';
    return recurrenceInterval === 1 ? singular : `${singular}s`;
  }, [mode, frequency, recurrenceUnit, recurrenceInterval]);

  const modeHelperText = useMemo(() => {
    if (mode === RECURRENCE_MODES.FIXED_SCHEDULE) {
      return 'Follows the calendar schedule (e.g., every Monday) regardless of when you mark it complete.';
    }
    if (mode === RECURRENCE_MODES.COMPLETION_BASED) {
      return 'Calculates the next due date from the moment you mark it complete (e.g., 7 days after finishing).';
    }
    return 'Happens once for its scheduled date and time with no automatic future occurrences.';
  }, [mode]);

  const summaryText = useMemo(
    () =>
      formatCombinedScheduleRulesSummary(draftRecurrence, draftRepeatConfig),
    [draftRecurrence, draftRepeatConfig]
  );

  const handleApply = () => {
    onApply({
      recurrence: draftRecurrence,
      repeatConfig: draftRepeatConfig,
    });
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView
        style={[styles.screen, { backgroundColor: colors.background }]}
        edges={['top', 'bottom']}
      >
        <ScreenHeader
          title="Repeat & follow-up alerts"
          leftIcon="arrow_back"
          onLeftPress={onClose}
          bordered
          rightElement={
            <Button
              label="Apply"
              variant="primary"
              size="sm"
              onPress={handleApply}
            />
          }
        />

        <ScrollView
          contentContainerStyle={{
            padding: spacing.lg,
            gap: spacing.lg,
            paddingBottom: spacing.section,
          }}
        >
          <Card tone="primary" bordered={false}>
            <View style={styles.summaryRow}>
              <AppIcon
                name="event_repeat"
                size={22}
                color={colors.onPrimaryContainer}
              />
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    typography.labelMd,
                    { color: colors.onPrimaryContainer },
                  ]}
                >
                  Summary
                </Text>
                <Text
                  style={[
                    typography.titleMd,
                    { color: colors.onPrimaryContainer, marginTop: 2 },
                  ]}
                >
                  {summaryText}
                </Text>
              </View>
            </View>
          </Card>

          {/* Section 1: Recurrence */}
          <Card tone="low" style={{ gap: spacing.md }}>
            <View>
              <Text style={typography.titleMd}>Repeat reminder</Text>
              <Text style={[typography.bodySm, { marginTop: 2 }]}>
                Choose if and when this reminder comes back
              </Text>
            </View>

            <SegmentedControl
              options={RECURRENCE_MODE_OPTIONS}
              value={mode}
              onChange={setMode}
            />

            <Text style={typography.bodySm}>{modeHelperText}</Text>

            {mode !== 'none' ? (
              <>
                <View
                  style={[
                    styles.divider,
                    { backgroundColor: colors.outlineVariant },
                  ]}
                />

                {mode === RECURRENCE_MODES.FIXED_SCHEDULE ? (
                  <View style={{ gap: spacing.sm }}>
                    <Text style={typography.labelMd}>Frequency</Text>
                    <SegmentedControl
                      options={FIXED_FREQUENCY_OPTIONS}
                      value={frequency}
                      onChange={setFrequency}
                    />
                  </View>
                ) : (
                  <View style={{ gap: spacing.sm }}>
                    <Text style={typography.labelMd}>Interval unit</Text>
                    <View style={styles.chipWrap}>
                      {COMPLETION_UNIT_OPTIONS.map((opt) => (
                        <Chip
                          key={opt.value}
                          label={opt.label}
                          selected={recurrenceUnit === opt.value}
                          onPress={() => setRecurrenceUnit(opt.value)}
                        />
                      ))}
                    </View>
                  </View>
                )}

                <View
                  style={[
                    styles.divider,
                    { backgroundColor: colors.outlineVariant },
                  ]}
                />

                <View style={styles.stepperRow}>
                  <Text style={typography.labelLg}>Repeat every</Text>
                  <View style={styles.stepperControls}>
                    <IconButton
                      icon="remove"
                      size={34}
                      accessibilityLabel="Decrease interval"
                      onPress={() =>
                        setRecurrenceInterval((v) => Math.max(1, v - 1))
                      }
                    />
                    <Text
                      style={[
                        typography.monoSm,
                        {
                          minWidth: 74,
                          textAlign: 'center',
                          color: colors.onSurface,
                          fontSize: 14,
                        },
                      ]}
                    >
                      {recurrenceInterval} {unitLabel}
                    </Text>
                    <IconButton
                      icon="add"
                      size={34}
                      accessibilityLabel="Increase interval"
                      onPress={() =>
                        setRecurrenceInterval((v) => Math.min(365, v + 1))
                      }
                    />
                  </View>
                </View>

                {mode === RECURRENCE_MODES.FIXED_SCHEDULE &&
                frequency === RECURRENCE_FREQUENCIES.WEEKLY ? (
                  <>
                    <View
                      style={[
                        styles.divider,
                        { backgroundColor: colors.outlineVariant },
                      ]}
                    />
                    <View style={{ gap: spacing.sm }}>
                      <Text style={typography.labelMd}>On days</Text>
                      <View style={styles.weekdayRow}>
                        {WEEKDAY_OPTIONS.map((day) => {
                          const active = weekdays.includes(day.value);
                          return (
                            <Pressable
                              key={day.value}
                              onPress={() => toggleWeekday(day.value)}
                              accessibilityRole="button"
                              style={[
                                styles.weekdayCircle,
                                {
                                  backgroundColor: active
                                    ? colors.primaryContainer
                                    : colors.surfaceContainer,
                                  borderColor: active
                                    ? colors.primary
                                    : colors.outlineVariant,
                                  borderRadius: radii.pill,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  typography.labelMd,
                                  {
                                    color: active
                                      ? colors.onPrimaryContainer
                                      : colors.onSurfaceVariant,
                                    fontWeight: active ? '700' : '500',
                                  },
                                ]}
                              >
                                {(day.shortLabel ?? day.label ?? '').slice(0, 1)}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  </>
                ) : null}

                {dueDate ? (
                  <>
                    <View
                      style={[
                        styles.divider,
                        { backgroundColor: colors.outlineVariant },
                      ]}
                    />
                    <View style={styles.stepperRow}>
                      <Text style={typography.labelMd}>At time</Text>
                      <Badge
                        label={formatTimeOnly(dueDate.toISOString())}
                        tone="secondary"
                      />
                    </View>
                  </>
                ) : null}
              </>
            ) : null}
          </Card>

          {/* Section 2: Follow-up Alerts if Missed */}
          <Card tone="low" style={{ gap: spacing.md }}>
            <ToggleRow
              title="Keep alerting if missed"
              subtitle="Send extra nudges after the due time until you respond (works for one-time & recurring reminders)"
              value={followUpEnabled}
              onValueChange={setFollowUpEnabled}
            />

            {followUpEnabled ? (
              <>
                <View style={styles.chipWrap}>
                  {REPEAT_INTERVAL_PRESETS.map((preset) => {
                    const selected =
                      alertIntervalValue === preset.value &&
                      alertIntervalUnit === preset.unit;
                    return (
                      <Chip
                        key={`${preset.value}-${preset.unit}`}
                        label={preset.label}
                        selected={selected}
                        onPress={() => {
                          setAlertIntervalValue(preset.value);
                          setAlertIntervalUnit(preset.unit);
                        }}
                      />
                    );
                  })}
                </View>

                <View
                  style={[
                    styles.divider,
                    { backgroundColor: colors.outlineVariant },
                  ]}
                />

                <Text style={typography.labelLg}>Stop alerting when</Text>

                <View style={{ gap: spacing.sm }}>
                  {REPEAT_END_CONDITION_OPTIONS.filter(
                    (opt) => opt.value !== REPEAT_END_CONDITIONS.NONE
                  ).map((opt) => {
                    const selected = endCondition === opt.value;
                    return (
                      <Pressable
                        key={opt.value}
                        onPress={() => setEndCondition(opt.value)}
                        accessibilityRole="radio"
                        style={[
                          styles.radioCard,
                          {
                            backgroundColor: selected
                              ? colors.primaryContainer
                              : colors.surfaceContainer,
                            borderColor: selected
                              ? colors.primary
                              : colors.outlineVariant,
                            borderRadius: radii.md,
                            padding: spacing.md,
                          },
                        ]}
                      >
                        <View style={{ flex: 1 }}>
                          <Text
                            style={[
                              typography.labelLg,
                              {
                                color: selected
                                  ? colors.onPrimaryContainer
                                  : colors.onSurface,
                              },
                            ]}
                          >
                            {opt.label}
                          </Text>
                          {opt.explanation ? (
                            <Text
                              style={[
                                typography.bodySm,
                                {
                                  color: selected
                                    ? colors.onPrimaryContainer
                                    : colors.onSurfaceVariant,
                                  marginTop: 2,
                                },
                              ]}
                            >
                              {opt.explanation}
                            </Text>
                          ) : null}
                        </View>
                        <View
                          style={[
                            styles.radioOuter,
                            {
                              borderColor: selected
                                ? colors.onPrimaryContainer
                                : colors.outline,
                            },
                          ]}
                        >
                          {selected ? (
                            <View
                              style={[
                                styles.radioInner,
                                { backgroundColor: colors.onPrimaryContainer },
                              ]}
                            />
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>

                {endCondition === REPEAT_END_CONDITIONS.MAX_COUNT ? (
                  <View
                    style={[
                      styles.maxBox,
                      {
                        backgroundColor: colors.surfaceContainer,
                        borderColor: colors.outlineVariant,
                        borderRadius: radii.md,
                        padding: spacing.md,
                      },
                    ]}
                  >
                    <Text style={typography.labelMd}>Max notifications</Text>
                    <TextInput
                      value={maxOccurrences}
                      onChangeText={setMaxOccurrences}
                      keyboardType="number-pad"
                      maxLength={2}
                      style={[
                        typography.monoSm,
                        styles.maxInput,
                        {
                          color: colors.onSurface,
                          borderColor: colors.outlineVariant,
                          backgroundColor: colors.surfaceContainerLowest,
                          borderRadius: radii.sm,
                        },
                      ]}
                    />
                  </View>
                ) : null}
              </>
            ) : null}
          </Card>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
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
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  stepperControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  weekdayRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  weekdayCircle: {
    width: 38,
    height: 38,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  maxBox: {
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  maxInput: {
    borderWidth: 1,
    width: 72,
    paddingHorizontal: 10,
    paddingVertical: 6,
    textAlign: 'center',
  },
});
