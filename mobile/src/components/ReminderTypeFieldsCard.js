import { StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { DEFAULT_CURRENCY_CODE, getCurrencyInfo } from '../domain/currency';
import {
  BILLING_CYCLE_OPTIONS,
  BILLING_CYCLES,
  getReminderTypeInfo,
  REMINDER_TYPES,
} from '../domain/reminders/types';
import { useTheme } from '../theme';
import { AppIcon, Card, Chip } from './ui';

export function ReminderTypeFieldsCard({
  reminderType,
  metadata = {},
  currencyCode = DEFAULT_CURRENCY_CODE,
  errors = {},
  onChangeMetadata,
}) {
  const { colors, typography, radii, spacing } = useTheme();

  if (!reminderType || reminderType === REMINDER_TYPES.GENERAL) {
    return null;
  }

  const typeInfo = getReminderTypeInfo(reminderType);
  const currency = getCurrencyInfo(metadata?.currency || currencyCode);

  const patch = (updates) => {
    onChangeMetadata({
      ...(metadata ?? {}),
      ...updates,
    });
  };

  const inputStyle = (hasError) => [
    typography.bodyMd,
    styles.input,
    {
      backgroundColor: colors.surfaceContainer,
      borderColor: hasError ? colors.error : colors.outlineVariant,
      color: colors.onSurface,
      borderRadius: radii.md,
    },
  ];

  return (
    <Card tone="low" style={{ gap: spacing.md }}>
      <View style={styles.headerRow}>
        <AppIcon name={typeInfo.icon} size={18} color={colors.primary} />
        <Text style={typography.titleMd}>{typeInfo.label} details</Text>
      </View>

      {reminderType === REMINDER_TYPES.BILL ? (
        <>
          <View style={{ gap: 6 }}>
            <Text style={typography.labelMd}>Biller / Provider</Text>
            <TextInput
              value={metadata?.provider ?? ''}
              onChangeText={(v) => patch({ provider: v })}
              placeholder="e.g., Meralco, PLDT, Landlord"
              placeholderTextColor={colors.onSurfaceVariant}
              maxLength={160}
              style={inputStyle(false)}
            />
          </View>

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={typography.labelMd}>Variable amount</Text>
              <Text style={typography.bodySm}>
                Amount changes each billing cycle (e.g., electricity, water)
              </Text>
            </View>
            <Switch
              value={Boolean(metadata?.isVariableAmount)}
              onValueChange={(v) => patch({ isVariableAmount: v })}
              trackColor={{
                false: colors.surfaceContainerHigh,
                true: colors.primaryContainer,
              }}
              thumbColor={
                metadata?.isVariableAmount ? colors.primary : colors.outline
              }
            />
          </View>

          <View style={{ gap: 6 }}>
            <Text style={typography.labelMd}>
              {metadata?.isVariableAmount
                ? `Estimated amount (${currency.symbol} ${currency.code}, optional)`
                : `Amount (${currency.symbol} ${currency.code})`}
            </Text>
            <TextInput
              value={
                metadata?.amount !== null && metadata?.amount !== undefined
                  ? String(metadata.amount)
                  : ''
              }
              onChangeText={(v) => patch({ amount: v, currency: currency.code })}
              placeholder={`0.00`}
              placeholderTextColor={colors.onSurfaceVariant}
              keyboardType="decimal-pad"
              style={inputStyle(Boolean(errors.amount))}
            />
            {errors.amount ? (
              <Text style={[typography.bodySm, { color: colors.error }]}>
                {errors.amount}
              </Text>
            ) : null}
          </View>

          <View style={{ gap: 6 }}>
            <Text style={typography.labelMd}>Account / Reference # (optional)</Text>
            <TextInput
              value={metadata?.accountReference ?? ''}
              onChangeText={(v) => patch({ accountReference: v })}
              placeholder="Account or meter number"
              placeholderTextColor={colors.onSurfaceVariant}
              maxLength={160}
              style={inputStyle(false)}
            />
          </View>

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={typography.labelMd}>Auto-pay enabled</Text>
              <Text style={typography.bodySm}>
                Marks this bill as automatically debited
              </Text>
            </View>
            <Switch
              value={Boolean(metadata?.autoPay)}
              onValueChange={(v) => patch({ autoPay: v })}
              trackColor={{
                false: colors.surfaceContainerHigh,
                true: colors.primaryContainer,
              }}
              thumbColor={metadata?.autoPay ? colors.primary : colors.outline}
            />
          </View>
        </>
      ) : null}

      {reminderType === REMINDER_TYPES.SUBSCRIPTION ? (
        <>
          <View style={{ gap: 6 }}>
            <Text style={typography.labelMd}>Service / Provider</Text>
            <TextInput
              value={metadata?.provider ?? ''}
              onChangeText={(v) => patch({ provider: v })}
              placeholder="e.g., Netflix, Spotify, iCloud"
              placeholderTextColor={colors.onSurfaceVariant}
              maxLength={160}
              style={inputStyle(false)}
            />
          </View>

          <View style={{ gap: 6 }}>
            <Text style={typography.labelMd}>
              Price ({currency.symbol} {currency.code})
            </Text>
            <TextInput
              value={
                metadata?.amount !== null && metadata?.amount !== undefined
                  ? String(metadata.amount)
                  : ''
              }
              onChangeText={(v) => patch({ amount: v, currency: currency.code })}
              placeholder="e.g., 549"
              placeholderTextColor={colors.onSurfaceVariant}
              keyboardType="decimal-pad"
              style={inputStyle(Boolean(errors.amount))}
            />
            {errors.amount ? (
              <Text style={[typography.bodySm, { color: colors.error }]}>
                {errors.amount}
              </Text>
            ) : null}
          </View>

          <View style={{ gap: spacing.xs }}>
            <Text style={typography.labelMd}>Billing cycle</Text>
            <View style={styles.chipWrap}>
              {BILLING_CYCLE_OPTIONS.map((opt) => (
                <Chip
                  key={opt.value}
                  label={opt.label}
                  selected={
                    (metadata?.billingCycle ?? BILLING_CYCLES.MONTHLY) ===
                    opt.value
                  }
                  onPress={() => patch({ billingCycle: opt.value })}
                />
              ))}
            </View>
          </View>

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={typography.labelMd}>Auto-renew</Text>
              <Text style={typography.bodySm}>
                Renews automatically unless cancelled
              </Text>
            </View>
            <Switch
              value={metadata?.autoRenew !== undefined ? Boolean(metadata.autoRenew) : true}
              onValueChange={(v) => patch({ autoRenew: v })}
              trackColor={{
                false: colors.surfaceContainerHigh,
                true: colors.primaryContainer,
              }}
              thumbColor={
                (metadata?.autoRenew ?? true) ? colors.primary : colors.outline
              }
            />
          </View>

          <View style={{ gap: 6 }}>
            <Text style={typography.labelMd}>Manage / Cancel link or note (optional)</Text>
            <TextInput
              value={metadata?.manageUrl ?? ''}
              onChangeText={(v) => patch({ manageUrl: v })}
              placeholder="e.g., netflix.com/account or App Store"
              placeholderTextColor={colors.onSurfaceVariant}
              autoCapitalize="none"
              maxLength={300}
              style={inputStyle(false)}
            />
          </View>
        </>
      ) : null}

      {reminderType === REMINDER_TYPES.MEDICATION ? (
        <>
          <View style={{ gap: 6 }}>
            <Text style={typography.labelMd}>Dosage (optional)</Text>
            <TextInput
              value={metadata?.dosage ?? ''}
              onChangeText={(v) => patch({ dosage: v })}
              placeholder="e.g., 500mg, 1 tablet"
              placeholderTextColor={colors.onSurfaceVariant}
              maxLength={160}
              style={inputStyle(false)}
            />
          </View>

          <View style={{ gap: 6 }}>
            <Text style={typography.labelMd}>Instructions (optional)</Text>
            <TextInput
              value={metadata?.instructions ?? ''}
              onChangeText={(v) => patch({ instructions: v })}
              placeholder="e.g., Take after meals"
              placeholderTextColor={colors.onSurfaceVariant}
              maxLength={160}
              style={inputStyle(false)}
            />
          </View>

          <View style={{ gap: 6 }}>
            <Text style={typography.labelMd}>Remaining count (optional)</Text>
            <TextInput
              value={
                metadata?.refillCount !== null && metadata?.refillCount !== undefined
                  ? String(metadata.refillCount)
                  : ''
              }
              onChangeText={(v) => patch({ refillCount: v })}
              placeholder="e.g., 30"
              placeholderTextColor={colors.onSurfaceVariant}
              keyboardType="number-pad"
              style={inputStyle(Boolean(errors.refillCount))}
            />
            {errors.refillCount ? (
              <Text style={[typography.bodySm, { color: colors.error }]}>
                {errors.refillCount}
              </Text>
            ) : null}
          </View>
        </>
      ) : null}

      {reminderType === REMINDER_TYPES.BIRTHDAY ? (
        <>
          <View style={{ gap: spacing.xs }}>
            <Text style={typography.labelMd}>Occasion</Text>
            <View style={styles.chipWrap}>
              <Chip
                label="Birthday"
                selected={(metadata?.eventKind ?? 'birthday') === 'birthday'}
                onPress={() => patch({ eventKind: 'birthday' })}
              />
              <Chip
                label="Anniversary"
                selected={metadata?.eventKind === 'anniversary'}
                onPress={() => patch({ eventKind: 'anniversary' })}
              />
            </View>
          </View>

          <View style={{ gap: 6 }}>
            <Text style={typography.labelMd}>Person / Event name (optional)</Text>
            <TextInput
              value={metadata?.personName ?? ''}
              onChangeText={(v) => patch({ personName: v })}
              placeholder="e.g., Mom, Wedding Anniversary"
              placeholderTextColor={colors.onSurfaceVariant}
              maxLength={160}
              style={inputStyle(false)}
            />
          </View>

          <View style={{ gap: 6 }}>
            <Text style={typography.labelMd}>
              {metadata?.eventKind === 'anniversary'
                ? 'Start year (optional)'
                : 'Birth year (optional)'}
            </Text>
            <TextInput
              value={
                metadata?.originYear !== null && metadata?.originYear !== undefined
                  ? String(metadata.originYear)
                  : ''
              }
              onChangeText={(v) => patch({ originYear: v })}
              placeholder="e.g., 1996"
              placeholderTextColor={colors.onSurfaceVariant}
              keyboardType="number-pad"
              maxLength={4}
              style={inputStyle(Boolean(errors.originYear))}
            />
            {errors.originYear ? (
              <Text style={[typography.bodySm, { color: colors.error }]}>
                {errors.originYear}
              </Text>
            ) : null}
          </View>
        </>
      ) : null}

      {reminderType === REMINDER_TYPES.MAINTENANCE ? (
        <>
          <View style={{ gap: 6 }}>
            <Text style={typography.labelMd}>Item / Vehicle (optional)</Text>
            <TextInput
              value={metadata?.assetName ?? ''}
              onChangeText={(v) => patch({ assetName: v })}
              placeholder="e.g., Honda Civic, Living Room AC"
              placeholderTextColor={colors.onSurfaceVariant}
              maxLength={160}
              style={inputStyle(false)}
            />
          </View>

          <View style={{ gap: 6 }}>
            <Text style={typography.labelMd}>Service interval / Mileage (optional)</Text>
            <TextInput
              value={metadata?.intervalNote ?? ''}
              onChangeText={(v) => patch({ intervalNote: v })}
              placeholder="e.g., Every 5,000 km or 6 months"
              placeholderTextColor={colors.onSurfaceVariant}
              maxLength={160}
              style={inputStyle(false)}
            />
          </View>

          <View style={{ gap: 6 }}>
            <Text style={typography.labelMd}>Shop / Provider (optional)</Text>
            <TextInput
              value={metadata?.serviceProvider ?? ''}
              onChangeText={(v) => patch({ serviceProvider: v })}
              placeholder="e.g., Casa Service Center"
              placeholderTextColor={colors.onSurfaceVariant}
              maxLength={160}
              style={inputStyle(false)}
            />
          </View>
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  switchRow: {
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
});
