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
import {
  INTERVAL_UNITS,
  REPEAT_END_CONDITION_OPTIONS,
  REPEAT_END_CONDITIONS,
  REPEAT_INTERVAL_PRESETS,
} from '../domain/recurrence/constants';
import { formatRepeatSummary } from '../domain/notifications/repeatPlanner';
import { useTheme } from '../theme';
import {
  AppIcon,
  Badge,
  Button,
  Card,
  Chip,
  ScreenHeader,
  ToggleRow,
} from './ui';

export function NotificationRulesModal({
  visible,
  initialRepeatConfig,
  onClose,
  onApply,
}) {
  const { colors, typography, radii, spacing } = useTheme();

  const [intervalEnabled, setIntervalEnabled] = useState(
    (initialRepeatConfig?.endCondition ?? REPEAT_END_CONDITIONS.NONE) !==
      REPEAT_END_CONDITIONS.NONE
  );
  const [endCondition, setEndCondition] = useState(
    initialRepeatConfig?.endCondition &&
      initialRepeatConfig.endCondition !== REPEAT_END_CONDITIONS.NONE
      ? initialRepeatConfig.endCondition
      : REPEAT_END_CONDITIONS.UNTIL_ACKNOWLEDGED
  );
  const [intervalValue, setIntervalValue] = useState(
    initialRepeatConfig?.intervalValue ?? 15
  );
  const [intervalUnit, setIntervalUnit] = useState(
    initialRepeatConfig?.intervalUnit ?? INTERVAL_UNITS.MINUTES
  );
  const [maxOccurrences, setMaxOccurrences] = useState(
    String(initialRepeatConfig?.maxOccurrences ?? 8)
  );

  useEffect(() => {
    if (visible) {
      const enabled =
        (initialRepeatConfig?.endCondition ?? REPEAT_END_CONDITIONS.NONE) !==
        REPEAT_END_CONDITIONS.NONE;
      setIntervalEnabled(enabled);
      setEndCondition(
        enabled
          ? initialRepeatConfig.endCondition
          : REPEAT_END_CONDITIONS.UNTIL_ACKNOWLEDGED
      );
      setIntervalValue(initialRepeatConfig?.intervalValue ?? 15);
      setIntervalUnit(
        initialRepeatConfig?.intervalUnit ?? INTERVAL_UNITS.MINUTES
      );
      setMaxOccurrences(String(initialRepeatConfig?.maxOccurrences ?? 8));
    }
  }, [visible, initialRepeatConfig]);

  const draftConfig = useMemo(() => {
    if (!intervalEnabled) {
      return { endCondition: REPEAT_END_CONDITIONS.NONE };
    }
    return {
      endCondition,
      intervalValue,
      intervalUnit,
      maxOccurrences:
        endCondition === REPEAT_END_CONDITIONS.MAX_COUNT
          ? Number.parseInt(maxOccurrences, 10) || 3
          : null,
    };
  }, [intervalEnabled, endCondition, intervalValue, intervalUnit, maxOccurrences]);

  const summaryText = useMemo(() => {
    if (!intervalEnabled) {
      return 'Single alert at due time.';
    }
    return formatRepeatSummary(draftConfig) || 'Interval repeating enabled.';
  }, [intervalEnabled, draftConfig]);

  const handleApply = () => {
    onApply(draftConfig);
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
          title="Notification rules"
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
                name="notifications_active"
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
                  Configuration summary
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

          <Card tone="low">
            <View style={styles.comingSoonHeader}>
              <View style={{ flex: 1 }}>
                <Text style={typography.titleMd}>One-time & advance alerts</Text>
                <Text style={[typography.bodySm, { marginTop: 2 }]}>
                  Always notifies at the scheduled due time
                </Text>
              </View>
              <Badge label="At due time" tone="secondary" />
            </View>
          </Card>

          <Card tone="low">
            <View style={styles.comingSoonHeader}>
              <View style={{ flex: 1 }}>
                <Text style={typography.titleMd}>Multiple scheduled times</Text>
                <Text style={[typography.bodySm, { marginTop: 2 }]}>
                  Advance & multi-time-of-day alerts
                </Text>
              </View>
              <Badge label="Coming soon" tone="neutral" />
            </View>
          </Card>

          <Card tone="low" style={{ gap: spacing.md }}>
            <ToggleRow
              title="Interval repeating"
              subtitle="Keep reminding at a steady interval"
              value={intervalEnabled}
              onValueChange={setIntervalEnabled}
            />

            {intervalEnabled ? (
              <>
                <View style={styles.chipWrap}>
                  {REPEAT_INTERVAL_PRESETS.map((preset) => {
                    const selected =
                      intervalValue === preset.value &&
                      intervalUnit === preset.unit;
                    return (
                      <Chip
                        key={`${preset.value}-${preset.unit}`}
                        label={preset.label}
                        selected={selected}
                        onPress={() => {
                          setIntervalValue(preset.value);
                          setIntervalUnit(preset.unit);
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

                <Text style={typography.labelLg}>Stop repeating</Text>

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
                          {opt.description ? (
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
                              {opt.description}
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
  comingSoonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
