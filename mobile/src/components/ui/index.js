import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useTheme } from '../../theme';
import { AppIcon } from './AppIcon';
import { BrandMark } from './BrandMark';

export { AppIcon, BrandMark };

export function IconButton({ icon, onPress, accessibilityLabel, variant = 'outlined', size = 40 }) {
  const { colors, radii } = useTheme();
  const isTinted = variant === 'tinted';
  const isPrimary = variant === 'primary';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          borderRadius: radii.pill,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: isPrimary
            ? colors.primary
            : isTinted
              ? colors.secondaryContainer
              : colors.surfaceContainerLow,
          borderWidth: isPrimary || isTinted ? 0 : 1,
          borderColor: colors.outlineVariant,
          opacity: pressed ? 0.78 : 1,
        },
      ]}
    >
      <AppIcon
        name={icon}
        size={20}
        color={
          isPrimary
            ? colors.onPrimary
            : isTinted
              ? colors.onSecondaryContainer
              : colors.onSurface
        }
      />
    </Pressable>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  leftIcon,
  onLeftPress,
  leftLabel = 'Back',
  rightElement,
  bordered = false,
}) {
  const { colors, typography, spacing } = useTheme();

  return (
    <View
      style={[
        styles.headerRow,
        {
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.md,
          backgroundColor: colors.background,
          borderBottomWidth: bordered ? 1 : 0,
          borderBottomColor: colors.outlineVariant,
        },
      ]}
    >
      <View style={styles.headerLeft}>
        {leftIcon && onLeftPress ? (
          <IconButton
            icon={leftIcon}
            onPress={onLeftPress}
            accessibilityLabel={leftLabel}
            size={38}
          />
        ) : null}
        <View style={styles.headerTextWrap}>
          <Text
            style={leftIcon ? typography.headlineMd : typography.displayLg}
            numberOfLines={1}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text style={[typography.bodySm, { marginTop: 2 }]} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      {rightElement ? <View style={styles.headerRight}>{rightElement}</View> : null}
    </View>
  );
}

export function Card({
  children,
  tone = 'low',
  bordered = true,
  borderColor,
  style,
  onPress,
}) {
  const { colors, radii, spacing } = useTheme();

  const toneBg = {
    lowest: colors.surfaceContainerLowest,
    low: colors.surfaceContainerLow,
    default: colors.surfaceContainer,
    high: colors.surfaceContainerHigh,
    primary: colors.primaryContainer,
    error: colors.errorContainer,
    success: colors.successContainer,
  }[tone] ?? colors.surfaceContainerLow;

  const containerStyle = [
    {
      backgroundColor: toneBg,
      borderRadius: radii.lg,
      padding: spacing.lg,
      borderWidth: bordered ? 1 : 0,
      borderColor: borderColor ?? colors.outlineVariant,
    },
    style,
  ];

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        style={({ pressed }) => [containerStyle, pressed && { opacity: 0.85 }]}
      >
        {children}
      </Pressable>
    );
  }

  return <View style={containerStyle}>{children}</View>;
}

export function Badge({ label, tone = 'neutral', icon, style }) {
  const { colors, typography, radii, spacing } = useTheme();

  const tones = {
    neutral: { bg: colors.surfaceContainerHigh, text: colors.onSurfaceVariant },
    primary: { bg: colors.primaryContainer, text: colors.onPrimaryContainer },
    secondary: { bg: colors.secondaryContainer, text: colors.onSecondaryContainer },
    error: { bg: colors.errorContainer, text: colors.onErrorContainer },
    warning: { bg: colors.warningContainer, text: colors.onWarningContainer },
    success: { bg: colors.successContainer, text: colors.onSuccessContainer },
    tertiary: { bg: colors.tertiaryContainer, text: colors.onTertiaryContainer },
  };
  const palette = tones[tone] ?? tones.neutral;

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: palette.bg,
          borderRadius: radii.pill,
          paddingHorizontal: spacing.sm + 2,
          paddingVertical: 3,
        },
        style,
      ]}
    >
      {icon ? <AppIcon name={icon} size={13} color={palette.text} /> : null}
      <Text style={[typography.labelSm, { color: palette.text }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export function Chip({
  label,
  selected = false,
  tone = 'primary',
  onPress,
  icon,
  style,
}) {
  const { colors, typography, radii, spacing } = useTheme();

  const selectedBg =
    tone === 'secondary' ? colors.secondaryContainer : colors.primaryContainer;
  const selectedText =
    tone === 'secondary' ? colors.onSecondaryContainer : colors.onPrimaryContainer;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? selectedBg : colors.surfaceContainerLow,
          borderColor: selected ? 'transparent' : colors.outlineVariant,
          borderWidth: 1,
          borderRadius: radii.pill,
          paddingHorizontal: spacing.md + 2,
          paddingVertical: spacing.xs + 3,
          opacity: pressed ? 0.8 : 1,
        },
        style,
      ]}
    >
      {icon ? (
        <AppIcon
          name={icon}
          size={15}
          color={selected ? selectedText : colors.onSurfaceVariant}
        />
      ) : null}
      <Text
        style={[
          typography.labelMd,
          { color: selected ? selectedText : colors.onSurfaceVariant },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  disabled = false,
  fullWidth = false,
  style,
}) {
  const { colors, typography, radii, spacing } = useTheme();

  const variants = {
    primary: {
      bg: colors.primary,
      text: colors.onPrimary,
      border: 'transparent',
    },
    secondary: {
      bg: colors.secondaryContainer,
      text: colors.onSecondaryContainer,
      border: 'transparent',
    },
    outlined: {
      bg: colors.surfaceContainerLow,
      text: colors.onSurface,
      border: colors.outlineVariant,
    },
    danger: {
      bg: colors.errorContainer,
      text: colors.onErrorContainer,
      border: 'transparent',
    },
    ghost: {
      bg: 'transparent',
      text: colors.primary,
      border: 'transparent',
    },
  };

  const palette = variants[variant] ?? variants.primary;
  const verticalPad = size === 'sm' ? 7 : size === 'lg' ? 14 : 10;
  const horizontalPad = size === 'sm' ? spacing.md : spacing.lg;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderWidth: palette.border === 'transparent' ? 0 : 1,
          borderRadius: radii.pill,
          paddingVertical: verticalPad,
          paddingHorizontal: horizontalPad,
          opacity: disabled ? 0.5 : pressed ? 0.82 : 1,
          alignSelf: fullWidth ? 'stretch' : 'auto',
        },
        style,
      ]}
    >
      {icon ? <AppIcon name={icon} size={size === 'sm' ? 16 : 18} color={palette.text} /> : null}
      <Text
        style={[
          size === 'sm' ? typography.labelMd : typography.labelLg,
          { color: palette.text },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function SegmentedControl({ options, value, onChange }) {
  const { colors, typography, radii } = useTheme();

  return (
    <View style={styles.segmentedRow}>
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.segmentedItem,
              {
                backgroundColor: selected
                  ? colors.primaryContainer
                  : colors.surfaceContainer,
                borderColor: selected ? 'transparent' : colors.outlineVariant,
                borderWidth: 1,
                borderRadius: radii.md,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Text
              style={[
                typography.labelMd,
                {
                  color: selected
                    ? colors.onPrimaryContainer
                    : colors.onSurfaceVariant,
                  fontWeight: selected ? '600' : '500',
                },
              ]}
              numberOfLines={1}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ToggleRow({ title, subtitle, value, onValueChange, disabled = false }) {
  const { colors, typography } = useTheme();

  return (
    <View style={styles.toggleRow}>
      <View style={styles.toggleCopy}>
        <Text style={[typography.labelLg, { color: colors.onSurface }]}>{title}</Text>
        {subtitle ? (
          <Text style={[typography.bodySm, { marginTop: 2 }]}>{subtitle}</Text>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ false: colors.surfaceVariant, true: colors.primary }}
        thumbColor={value ? colors.onPrimary : colors.outline}
      />
    </View>
  );
}

export function SectionHeader({ title, icon, iconColor, titleColor, rightText, onRightPress }) {
  const { colors, typography, spacing } = useTheme();

  return (
    <View style={[styles.sectionHeader, { marginBottom: spacing.sm }]}>
      <View style={styles.sectionTitleGroup}>
        {icon ? (
          <AppIcon name={icon} size={18} color={iconColor ?? colors.onSurface} />
        ) : null}
        <Text
          style={[
            typography.titleMd,
            { color: titleColor ?? colors.onSurface },
          ]}
        >
          {title}
        </Text>
      </View>
      {rightText ? (
        onRightPress ? (
          <Pressable onPress={onRightPress} hitSlop={8}>
            <Text style={[typography.labelMd, { color: colors.primary }]}>
              {rightText}
            </Text>
          </Pressable>
        ) : (
          <Text style={[typography.monoSm, { color: colors.onSurfaceVariant }]}>
            {rightText}
          </Text>
        )
      ) : null}
    </View>
  );
}

export function EmptyState({ icon = 'notifications', title, body, actionLabel, onAction }) {
  const { colors, typography, spacing, radii } = useTheme();

  return (
    <Card tone="low" style={{ alignItems: 'center', paddingVertical: spacing.xl }}>
      <View
        style={{
          width: 48,
          height: 48,
          borderRadius: radii.pill,
          backgroundColor: colors.secondaryContainer,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: spacing.md,
        }}
      >
        <AppIcon name={icon} size={24} color={colors.onSecondaryContainer} />
      </View>
      <Text style={[typography.titleMd, { textAlign: 'center', marginBottom: spacing.xs }]}>
        {title}
      </Text>
      {body ? (
        <Text
          style={[
            typography.bodyMd,
            { textAlign: 'center', marginBottom: actionLabel ? spacing.lg : 0 },
          ]}
        >
          {body}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} variant="primary" size="sm" />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  headerTextWrap: {
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  segmentedRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentedItem: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  toggleCopy: {
    flex: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
});
