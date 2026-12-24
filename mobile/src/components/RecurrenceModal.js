import { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  COMPLETION_UNIT_OPTIONS,
  FIXED_FREQUENCY_OPTIONS,
  INTERVAL_UNITS,
  RECURRENCE_FREQUENCIES,
  RECURRENCE_MODES,
  WEEKDAY_OPTIONS,
} from '../domain/recurrence/constants';
import { formatRecurrenceSummary } from '../domain/recurrence/calculator';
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
} from './ui';

export function RecurrenceModal({
  visible,
  initialRecurrence,
  dueDate,
  onClose,
  onApply,
}) {
  const { colors, typography, radii, spacing } = useTheme();

  const [mode, setMode] = useState(initialRecurrence?.mode ?? 'none');
  const [frequency, setFrequency] = useState(
    initialRecurrence?.frequency &&
      initialRecurrence.frequency !== RECURRENCE_FREQUENCIES.INTERVAL
      ? initialRecurrence.frequency
      : RECURRENCE_FREQUENCIES.WEEKLY
  );
  const [intervalValue, setIntervalValue] = useState(
    Number(initialRecurrence?.intervalValue) || 1
  );
  const [intervalUnit, setIntervalUnit] = useState(
    initialRecurrence?.intervalUnit ?? INTERVAL_UNITS.DAYS
  );
  const [weekdays, setWeekdays] = useState(
    Array.isArray(initialRecurrence?.weekdays) ? initialRecurrence.weekdays : []
  );

  useEffect(() => {
    if (visible) {
      setMode(initialRecurrence?.mode ?? 'none');
      setFrequency(
        initialRecurrence?.frequency &&
          initialRecurrence.frequency !== RECURRENCE_FREQUENCIES.INTERVAL
          ? initialRecurrence.frequency
          : RECURRENCE_FREQUENCIES.WEEKLY
      );
      setIntervalValue(Number(initialRecurrence?.intervalValue) || 1);
      setIntervalUnit(initialRecurrence?.intervalUnit ?? INTERVAL_UNITS.DAYS);
      setWeekdays(
        Array.isArray(initialRecurrence?.weekdays)
          ? initialRecurrence.weekdays
          : []
      );
    }
  }, [visible, initialRecurrence]);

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
        intervalValue,
        weekdays: frequency === RECURRENCE_FREQUENCIES.WEEKLY ? weekdays : [],
      };
    }
    return {
      mode: RECURRENCE_MODES.COMPLETION_BASED,
      frequency: RECURRENCE_FREQUENCIES.INTERVAL,
      intervalValue,
      intervalUnit,
    };
  }, [mode, frequency, intervalValue, intervalUnit, weekdays]);

  const unitLabel = useMemo(() => {
    if (mode === RECURRENCE_MODES.COMPLETION_BASED) {
      const found = COMPLETION_UNIT_OPTIONS.find((u) => u.value === intervalUnit);
      return found ? found.label.toLowerCase() : intervalUnit;
    }
    const singular = {
      [RECURRENCE_FREQUENCIES.DAILY]: 'day',
      [RECURRENCE_FREQUENCIES.WEEKLY]: 'week',
      [RECURRENCE_FREQUENCIES.MONTHLY]: 'month',
      [RECURRENCE_FREQUENCIES.YEARLY]: 'year',
    }[frequency] ?? 'day';
    return intervalValue === 1 ? singular : `${singular}s`;
  }, [mode, frequency, intervalUnit, intervalValue]);

  const summary = useMemo(() => {
    if (!draftRecurrence) {
      return {
        headline: 'Does not repeat',
        detail: 'This reminder will only trigger for its scheduled date and time.',
      };
    }
    const base = formatRecurrenceSummary(draftRecurrence);
    const detail =
      mode === RECURRENCE_MODES.FIXED_SCHEDULE
        ? 'Follows the calendar schedule regardless of when you mark it complete.'
        : 'Calculates the next due date from the moment you mark it complete.';
    return { headline: base, detail };
  }, [draftRecurrence, mode]);

  const handleApply = () => {
    onApply(draftRecurrence);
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
          title="Recurrence"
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
            gap: spacing.md,
            paddingBottom: spacing.section,
          }}
        >
          <Text style={typography.labelMd}>Recurrence mode</Text>

          <ModeCard
            title="Fixed schedule"
            description="Follows the calendar (e.g., every Monday at 8:00 AM), regardless of when you complete it."
            icon="calendar_month"
            selected={mode === RECURRENCE_MODES.FIXED_SCHEDULE}
            onPress={() => setMode(RECURRENCE_MODES.FIXED_SCHEDULE)}
          />

          <ModeCard
            title="Completion-based"
            description="Calculates the next date from the moment you finish (e.g., 7 days after completion)."
            icon="autorenew"
            tone="tertiary"
            selected={mode === RECURRENCE_MODES.COMPLETION_BASED}
            onPress={() => setMode(RECURRENCE_MODES.COMPLETION_BASED)}
          />

          <ModeCard
            title="Does not repeat"
            description="One-time reminder with no automatic future occurrences."
            icon="schedule"
            selected={mode === 'none'}
            onPress={() => setMode('none')}
          />

          {mode !== 'none' ? (
            <Card tone="low" style={{ gap: spacing.md, marginTop: spacing.xs }}>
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
                        selected={intervalUnit === opt.value}
                        onPress={() => setIntervalUnit(opt.value)}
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
                      setIntervalValue((v) => Math.max(1, v - 1))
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
                    {intervalValue} {unitLabel}
                  </Text>
                  <IconButton
                    icon="add"
                    size={34}
                    accessibilityLabel="Increase interval"
                    onPress={() =>
                      setIntervalValue((v) => Math.min(365, v + 1))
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
            </Card>
          ) : null}

          <Card tone="default" style={{ gap: 4 }}>
            <Text style={typography.labelMd}>Recurrence summary</Text>
            <Text style={typography.titleMd}>{summary.headline}</Text>
            <Text style={[typography.bodySm, { marginTop: 2 }]}>
              {summary.detail}
            </Text>
          </Card>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function ModeCard({ title, description, icon, selected, tone = 'primary', onPress }) {
  const { colors, typography, radii, spacing } = useTheme();
  const iconBg = selected
    ? colors.primary
    : tone === 'tertiary'
      ? colors.tertiaryContainer
      : colors.secondaryContainer;
  const iconColor = selected
    ? colors.onPrimary
    : tone === 'tertiary'
      ? colors.onTertiaryContainer
      : colors.onSecondaryContainer;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      style={[
        styles.modeCard,
        {
          backgroundColor: selected
            ? colors.primaryContainer
            : colors.surfaceContainerLow,
          borderColor: selected ? colors.primary : colors.outlineVariant,
          borderRadius: radii.lg,
          padding: spacing.lg,
        },
      ]}
    >
      <View
        style={[
          styles.modeIcon,
          { backgroundColor: iconBg, borderRadius: radii.pill },
        ]}
      >
        <AppIcon name={icon} size={20} color={iconColor} />
      </View>
      <View style={{ flex: 1 }}>
        <View style={styles.modeTitleRow}>
          <Text
            style={[
              typography.titleMd,
              {
                color: selected ? colors.onPrimaryContainer : colors.onSurface,
                flex: 1,
              },
            ]}
          >
            {title}
          </Text>
          {selected ? <Badge label="Selected" tone="neutral" /> : null}
        </View>
        <Text
          style={[
            typography.bodySm,
            {
              color: selected
                ? colors.onPrimaryContainer
                : colors.onSurfaceVariant,
              marginTop: 4,
            },
          ]}
        >
          {description}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  modeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderWidth: 1,
  },
  modeIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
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
});
