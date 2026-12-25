import { Image, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme';

const BRAND_R_SOURCE = require('../../../assets/brand-r-mark.png');

/**
 * In-app RemindMe "R" brand monogram, harmonized with the active light/dark theme.
 */
export function BrandMark({
  size = 36,
  showWordmark = false,
  wordmarkSize = 'md',
  style,
}) {
  const { colors, typography } = useTheme();
  const radius = Math.round(size * 0.28);
  const glyphSize = Math.round(size * 0.56);

  return (
    <View style={[styles.row, style]} accessible accessibilityLabel="RemindMe">
      <View
        style={[
          styles.badge,
          {
            width: size,
            height: size,
            borderRadius: radius,
            backgroundColor: colors.primaryContainer,
          },
        ]}
      >
        <Image
          source={BRAND_R_SOURCE}
          resizeMode="contain"
          style={{
            width: glyphSize,
            height: glyphSize,
            tintColor: colors.onPrimaryContainer,
          }}
        />
      </View>
      {showWordmark ? (
        <Text
          style={[
            wordmarkSize === 'lg' ? typography.headlineMd : typography.titleMd,
            { color: colors.onSurface },
          ]}
          numberOfLines={1}
        >
          RemindMe
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
