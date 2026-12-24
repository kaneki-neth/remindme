export const brandColors = {
  butter: '#F5CC81',
  mustard: '#B5892E',
  champagne: '#F6E0BB',
  cream: '#FFF8F0',
};

export const lightColors = {
  primary: '#785A1B',
  onPrimary: '#FFF8F1',
  primaryContainer: '#F5CC81',
  onPrimaryContainer: '#5E4302',

  secondary: '#6D5D40',
  onSecondary: '#FFF8F1',
  secondaryContainer: '#F6E0BB',
  onSecondaryContainer: '#5F5034',

  tertiary: '#536356',
  onTertiary: '#EBFEEC',
  tertiaryContainer: '#E3F6E4',
  onTertiaryContainer: '#4E5E51',

  error: '#A53C2C',
  onError: '#FFF7F6',
  errorContainer: '#FFDAD4',
  onErrorContainer: '#71160B',

  success: '#046D37',
  onSuccess: '#FFFFFF',
  successContainer: '#D5E7D6',
  onSuccessContainer: '#101F15',

  warning: '#8F4E00',
  onWarning: '#FFFFFF',
  warningContainer: '#FFDCC1',
  onWarningContainer: '#2E1500',

  background: '#FFF8F0',
  onBackground: '#373225',
  surface: '#FFF8F0',
  surfaceDim: '#E3D9C6',
  surfaceBright: '#FFF8F0',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#FBF3E4',
  surfaceContainer: '#F6EDDD',
  surfaceContainerHigh: '#F1E7D6',
  surfaceContainerHighest: '#EBE1CE',
  onSurface: '#373225',
  surfaceVariant: '#EBE1CE',
  onSurfaceVariant: '#655E4F',

  outline: '#817A6A',
  outlineVariant: '#BAB19F',

  inverseSurface: '#100E08',
  inverseOnSurface: '#A29C92',
  inversePrimary: '#F5CC81',

  // Legacy aliases for smooth compatibility
  surfaceMuted: '#F6EDDD',
  border: '#BAB19F',
  primarySoft: '#F6E0BB',
  textPrimary: '#373225',
  textSecondary: '#655E4F',
  textMuted: '#817A6A',
  successSoft: '#D5E7D6',
  danger: '#A53C2C',
  dangerSoft: '#FFDAD4',
};

export const darkColors = {
  primary: '#E4C287',
  onPrimary: '#533C0E',
  primaryContainer: '#674F1F',
  onPrimaryContainer: '#FFDFA9',

  secondary: '#D9C4A0',
  onSecondary: '#4C3E24',
  secondaryContainer: '#47391F',
  onSecondaryContainer: '#D2BC9A',

  tertiary: '#B9CBBB',
  onTertiary: '#243429',
  tertiaryContainer: '#3B4B3E',
  onTertiaryContainer: '#D5E7D6',

  error: '#F67864',
  onError: '#490200',
  errorContainer: '#842417',
  onErrorContainer: '#FFDAD4',

  success: '#80D997',
  onSuccess: '#00391A',
  successContainer: '#244F31',
  onSuccessContainer: '#D5E7D6',

  warning: '#FFB779',
  onWarning: '#4C2700',
  warningContainer: '#6C3A00',
  onWarningContainer: '#FFDCC1',

  background: '#100E08',
  onBackground: '#EEE4D1',
  surface: '#100E08',
  surfaceDim: '#100E08',
  surfaceBright: '#312C1F',
  surfaceContainerLowest: '#16130B',
  surfaceContainerLow: '#1D1910',
  surfaceContainer: '#231F15',
  surfaceContainerHigh: '#2A2519',
  surfaceContainerHighest: '#332D1F',
  onSurface: '#EEE4D1',
  surfaceVariant: '#2A2519',
  onSurfaceVariant: '#B3AA99',

  outline: '#7C7565',
  outlineVariant: '#4D4739',

  inverseSurface: '#FFF8F0',
  inverseOnSurface: '#59554C',
  inversePrimary: '#745B2A',

  // Legacy aliases
  surfaceMuted: '#231F15',
  border: '#4D4739',
  primarySoft: '#47391F',
  textPrimary: '#EEE4D1',
  textSecondary: '#B3AA99',
  textMuted: '#7C7565',
  successSoft: '#244F31',
  danger: '#F67864',
  dangerSoft: '#842417',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  section: 32,
};

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 9999,
};

export const fontFamilies = {
  displaySemiBold: 'RedHatText_600SemiBold',
  displayBold: 'RedHatText_700Bold',
  bodyRegular: 'RadioCanadaBig_400Regular',
  bodyMedium: 'RadioCanadaBig_500Medium',
  bodySemiBold: 'RadioCanadaBig_600SemiBold',
  monoMedium: 'FiraCode_500Medium',
};

export function createTypography(palette, fontsLoaded = true) {
  const displayBold = fontsLoaded ? fontFamilies.displayBold : undefined;
  const displaySemiBold = fontsLoaded ? fontFamilies.displaySemiBold : undefined;
  const bodyRegular = fontsLoaded ? fontFamilies.bodyRegular : undefined;
  const bodyMedium = fontsLoaded ? fontFamilies.bodyMedium : undefined;
  const bodySemiBold = fontsLoaded ? fontFamilies.bodySemiBold : undefined;
  const monoMedium = fontsLoaded ? fontFamilies.monoMedium : undefined;

  return {
    displayLg: {
      fontFamily: displayBold,
      fontSize: 28,
      lineHeight: 34,
      letterSpacing: -0.25,
      fontWeight: '700',
      color: palette.onSurface,
    },
    headlineLg: {
      fontFamily: displaySemiBold,
      fontSize: 24,
      lineHeight: 30,
      letterSpacing: -0.2,
      fontWeight: '600',
      color: palette.onSurface,
    },
    headlineMd: {
      fontFamily: displaySemiBold,
      fontSize: 20,
      lineHeight: 26,
      letterSpacing: -0.1,
      fontWeight: '600',
      color: palette.onSurface,
    },
    titleMd: {
      fontFamily: displaySemiBold,
      fontSize: 16,
      lineHeight: 22,
      fontWeight: '600',
      color: palette.onSurface,
    },
    bodyLg: {
      fontFamily: bodyRegular,
      fontSize: 16,
      lineHeight: 24,
      fontWeight: '400',
      color: palette.onSurface,
    },
    bodyMd: {
      fontFamily: bodyRegular,
      fontSize: 14,
      lineHeight: 20,
      fontWeight: '400',
      color: palette.onSurfaceVariant,
    },
    bodySm: {
      fontFamily: bodyRegular,
      fontSize: 12,
      lineHeight: 16,
      letterSpacing: 0.1,
      fontWeight: '400',
      color: palette.onSurfaceVariant,
    },
    labelLg: {
      fontFamily: bodySemiBold,
      fontSize: 14,
      lineHeight: 20,
      letterSpacing: 0.1,
      fontWeight: '600',
      color: palette.onSurface,
    },
    labelMd: {
      fontFamily: bodyMedium,
      fontSize: 12,
      lineHeight: 16,
      letterSpacing: 0.2,
      fontWeight: '500',
      color: palette.onSurfaceVariant,
    },
    labelSm: {
      fontFamily: bodyMedium,
      fontSize: 12,
      lineHeight: 14,
      letterSpacing: 0.2,
      fontWeight: '500',
      color: palette.onSurfaceVariant,
    },
    monoSm: {
      fontFamily: monoMedium,
      fontSize: 12,
      lineHeight: 16,
      fontWeight: '500',
      color: palette.onSurfaceVariant,
    },
    // Legacy aliases
    title: {
      fontFamily: displayBold,
      fontSize: 24,
      lineHeight: 30,
      fontWeight: '700',
      color: palette.onSurface,
    },
    heading: {
      fontFamily: displaySemiBold,
      fontSize: 17,
      lineHeight: 23,
      fontWeight: '600',
      color: palette.onSurface,
    },
    body: {
      fontFamily: bodyRegular,
      fontSize: 15,
      lineHeight: 22,
      color: palette.onSurfaceVariant,
    },
    caption: {
      fontFamily: bodyRegular,
      fontSize: 13,
      lineHeight: 18,
      color: palette.onSurfaceVariant,
    },
  };
}
