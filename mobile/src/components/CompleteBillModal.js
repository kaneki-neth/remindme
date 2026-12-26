import { useEffect, useState } from 'react';
import {
  Keyboard,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  DEFAULT_CURRENCY_CODE,
  getCurrencyInfo,
} from '../domain/currency';
import { useTheme } from '../theme';
import { AppIcon, Button } from './ui';

export function CompleteBillModal({
  visible,
  reminder,
  currencyCode = DEFAULT_CURRENCY_CODE,
  isSubmitting = false,
  onConfirm,
  onClose,
}) {
  const { colors, typography, radii, spacing } = useTheme();
  const effectiveCurrency = getCurrencyInfo(
    reminder?.typeMetadata?.currency || currencyCode
  );
  const isVariable = Boolean(reminder?.typeMetadata?.isVariableAmount);

  const [amountInput, setAmountInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [amountError, setAmountError] = useState(null);

  useEffect(() => {
    if (visible && reminder) {
      const presetAmount = reminder?.typeMetadata?.amount;
      setAmountInput(
        presetAmount !== null && presetAmount !== undefined
          ? String(presetAmount)
          : ''
      );
      setNoteInput('');
      setAmountError(null);
    }
  }, [visible, reminder]);

  const handleConfirm = () => {
    Keyboard.dismiss();
    setAmountError(null);

    const cleaned = amountInput.replace(/,/g, '').trim();
    let actualAmount = null;
    if (cleaned.length > 0) {
      const parsed = Number(cleaned);
      if (!Number.isFinite(parsed) || parsed < 0) {
        setAmountError('Enter a valid non-negative amount.');
        return;
      }
      actualAmount = Math.round(parsed * 100) / 100;
    }

    const trimmedNote = noteInput.trim();
    onConfirm({
      actualAmount,
      currency: effectiveCurrency.code,
      note: trimmedNote.length > 0 ? trimmedNote : null,
      paidAtUtc: new Date().toISOString(),
    });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.outlineVariant,
              borderRadius: radii.xl,
              padding: spacing.lg,
              gap: spacing.md,
            },
          ]}
        >
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={typography.titleMd}>Mark as paid</Text>
              <Text style={[typography.bodySm, { marginTop: 2 }]} numberOfLines={2}>
                {reminder?.title}
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close">
              <AppIcon name="close" size={20} color={colors.onSurfaceVariant} />
            </Pressable>
          </View>

          <View style={{ gap: 6 }}>
            <Text style={typography.labelMd}>
              {isVariable
                ? `Actual amount paid (${effectiveCurrency.symbol} ${effectiveCurrency.code})`
                : `Amount paid (${effectiveCurrency.symbol} ${effectiveCurrency.code})`}
            </Text>
            <TextInput
              value={amountInput}
              onChangeText={setAmountInput}
              placeholder="0.00"
              placeholderTextColor={colors.onSurfaceVariant}
              keyboardType="decimal-pad"
              style={[
                typography.bodyLg,
                styles.input,
                {
                  backgroundColor: colors.surfaceContainer,
                  borderColor: amountError ? colors.error : colors.outlineVariant,
                  color: colors.onSurface,
                  borderRadius: radii.md,
                },
              ]}
            />
            {amountError ? (
              <Text style={[typography.bodySm, { color: colors.error }]}>
                {amountError}
              </Text>
            ) : null}
          </View>

          <View style={{ gap: 6 }}>
            <Text style={typography.labelMd}>Payment note / Ref # (optional)</Text>
            <TextInput
              value={noteInput}
              onChangeText={setNoteInput}
              placeholder="e.g., Paid via GCash, Ref #12345"
              placeholderTextColor={colors.onSurfaceVariant}
              maxLength={160}
              style={[
                typography.bodyMd,
                styles.input,
                {
                  backgroundColor: colors.surfaceContainer,
                  borderColor: colors.outlineVariant,
                  color: colors.onSurface,
                  borderRadius: radii.md,
                },
              ]}
            />
          </View>

          <View style={styles.actionsRow}>
            <Button
              label="Cancel"
              variant="outlined"
              size="sm"
              onPress={onClose}
              style={{ flex: 1 }}
            />
            <Button
              label={isSubmitting ? 'Saving…' : 'Confirm paid'}
              variant="primary"
              size="sm"
              disabled={isSubmitting}
              onPress={handleConfirm}
              style={{ flex: 1.3 }}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  sheet: {
    borderWidth: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  input: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
});
