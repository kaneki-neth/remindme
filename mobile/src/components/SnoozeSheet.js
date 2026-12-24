import { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import {
  calculateSnoozeTarget,
  SNOOZE_PRESETS,
} from '../domain/notifications/snooze';
import { useTheme } from '../theme';
import { formatRelativeDueLabel } from '../utils/datetime';
import { AppIcon, Button, IconButton } from './ui';

const SHEET_OPTIONS = [
  { key: SNOOZE_PRESETS.FIVE_MINUTES, label: '5 min', minutes: 5 },
  { key: SNOOZE_PRESETS.TEN_MINUTES, label: '10 min', minutes: 10 },
  { key: SNOOZE_PRESETS.FIFTEEN_MINUTES, label: '15 min', minutes: 15 },
  { key: SNOOZE_PRESETS.THIRTY_MINUTES, label: '30 min', minutes: 30 },
  { key: SNOOZE_PRESETS.ONE_HOUR, label: '1 hour', minutes: 60 },
  { key: 'custom', label: 'Custom', minutes: null },
];

function presetKeyForMinutes(minutes) {
  const match = SHEET_OPTIONS.find((opt) => opt.minutes === minutes);
  return match ? match.key : SNOOZE_PRESETS.FIFTEEN_MINUTES;
}

export function SnoozeSheet({
  visible,
  reminderTitle = '',
  recurrenceNote = 'Postpones alert without changing recurrence',
  defaultMinutes = 15,
  initialPreset = null,
  onClose,
  onConfirm,
}) {
  const { colors, typography, radii, spacing } = useTheme();
  const [selectedKey, setSelectedKey] = useState(
    initialPreset ?? presetKeyForMinutes(defaultMinutes)
  );
  const [customDate, setCustomDate] = useState(() => {
    const next = new Date();
    next.setMinutes(next.getMinutes() + 45, 0, 0);
    return next;
  });
  const [pickerMode, setPickerMode] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (visible) {
      setSelectedKey(initialPreset ?? presetKeyForMinutes(defaultMinutes));
      setPickerMode(null);
      setIsSubmitting(false);
    }
  }, [visible, initialPreset, defaultMinutes]);

  const preview = useMemo(() => {
    if (selectedKey === 'custom') {
      return calculateSnoozeTarget({ customDate });
    }
    return calculateSnoozeTarget({ preset: selectedKey });
  }, [selectedKey, customDate]);

  const selectedLabel = useMemo(() => {
    if (selectedKey === 'custom') {
      return 'custom time';
    }
    const found = SHEET_OPTIONS.find((o) => o.key === selectedKey);
    return found ? found.label : '15 min';
  }, [selectedKey]);

  const handleSelectTile = (key) => {
    setSelectedKey(key);
    if (key === 'custom') {
      setPickerMode(Platform.OS === 'ios' ? 'datetime' : 'date');
    }
  };

  const handlePickerChange = (_event, chosen) => {
    if (Platform.OS === 'android') {
      if (pickerMode === 'date' && chosen) {
        const merged = new Date(customDate);
        merged.setFullYear(chosen.getFullYear(), chosen.getMonth(), chosen.getDate());
        setCustomDate(merged);
        setPickerMode('time');
        return;
      }
      setPickerMode(null);
    }
    if (chosen) {
      setCustomDate(chosen);
    }
  };

  const handleConfirm = async () => {
    if (!preview.isValid || isSubmitting) {
      return;
    }
    setIsSubmitting(true);
    try {
      if (selectedKey === 'custom') {
        await onConfirm({ customDate });
      } else {
        await onConfirm({ preset: selectedKey });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surfaceContainerLow,
              borderColor: colors.outlineVariant,
              borderTopLeftRadius: radii.xl,
              borderTopRightRadius: radii.xl,
              padding: spacing.lg,
              paddingBottom: spacing.xl,
            },
          ]}
        >
          <View
            style={[
              styles.handle,
              { backgroundColor: colors.outlineVariant },
            ]}
          />

          <View style={styles.sheetHeader}>
            <View style={{ flex: 1 }}>
              <Text style={typography.headlineMd}>Remind me again</Text>
              <Text style={[typography.bodySm, { marginTop: 2 }]} numberOfLines={2}>
                {reminderTitle
                  ? `${reminderTitle} · Starts timer from now without changing recurrence`
                  : recurrenceNote}
              </Text>
            </View>
            <IconButton
              icon="close"
              onPress={onClose}
              accessibilityLabel="Close remind again sheet"
              size={36}
            />
          </View>

          <Text style={[typography.labelMd, { marginBottom: spacing.sm }]}>
            Remind me again in
          </Text>

          <View style={styles.grid}>
            {SHEET_OPTIONS.map((option) => {
              const selected = selectedKey === option.key;
              return (
                <Pressable
                  key={option.key}
                  onPress={() => handleSelectTile(option.key)}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.tile,
                    {
                      backgroundColor: selected
                        ? colors.primaryContainer
                        : colors.surfaceContainer,
                      borderColor: selected
                        ? colors.primary
                        : colors.outlineVariant,
                      borderRadius: radii.md,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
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
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {pickerMode ? (
            <View style={{ marginBottom: spacing.md }}>
              <DateTimePicker
                value={customDate}
                mode={pickerMode}
                minimumDate={new Date()}
                onValueChange={handlePickerChange}
                onDismiss={() => setPickerMode(null)}
              />
            </View>
          ) : null}

          <View
            style={[
              styles.previewBox,
              {
                backgroundColor: colors.surfaceContainer,
                borderColor: colors.outlineVariant,
                borderRadius: radii.md,
                padding: spacing.md,
                marginBottom: spacing.lg,
              },
            ]}
          >
            <View style={styles.previewTop}>
              <Text style={typography.labelMd}>Next notification</Text>
              <Text
                style={[
                  typography.monoSm,
                  {
                    color: preview.isValid ? colors.primary : colors.error,
                    fontWeight: '600',
                  },
                ]}
              >
                {preview.isValid
                  ? formatRelativeDueLabel(preview.snoozedUntilUtc)
                  : preview.error}
              </Text>
            </View>
            <View style={styles.previewNoteRow}>
              <AppIcon
                name="event_repeat"
                size={15}
                color={colors.onSurfaceVariant}
              />
              <Text style={[typography.bodySm, { flex: 1 }]}>
                {recurrenceNote}
              </Text>
            </View>
          </View>

          <Button
            label={
              isSubmitting
                ? 'Scheduling…'
                : selectedKey === 'custom'
                  ? 'Remind me at custom time'
                  : `Remind me in ${selectedLabel}`
            }
            icon="snooze"
            variant="primary"
            size="lg"
            fullWidth
            disabled={!preview.isValid || isSubmitting}
            onPress={handleConfirm}
          />

          <Pressable
            onPress={onClose}
            style={styles.cancelWrap}
            accessibilityRole="button"
          >
            <Text style={[typography.labelMd, { color: colors.onSurfaceVariant }]}>
              Cancel
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 14, 8, 0.62)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderWidth: 1,
    borderBottomWidth: 0,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 99,
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 16,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  tile: {
    width: '31%',
    flexGrow: 1,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  previewBox: {
    borderWidth: 1,
    gap: 6,
  },
  previewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  previewNoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cancelWrap: {
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 4,
  },
});
