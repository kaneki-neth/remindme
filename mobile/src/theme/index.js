import {
  brandColors,
  createTypography,
  darkColors,
  fontFamilies,
  lightColors,
  radii,
  spacing,
} from './tokens';
import {
  DEFAULT_SNOOZE_META_KEY,
  getDefaultSnoozeMinutesPreference,
  getThemeModePreference,
  setDefaultSnoozeMinutesPreference,
  setThemeModePreference,
  THEME_MODE_META_KEY,
  THEME_MODES,
  ThemeProvider,
  useTheme,
} from './ThemeProvider';

export const colors = lightColors;
export const typography = createTypography(lightColors, false);

export {
  brandColors,
  createTypography,
  darkColors,
  DEFAULT_SNOOZE_META_KEY,
  fontFamilies,
  getDefaultSnoozeMinutesPreference,
  getThemeModePreference,
  lightColors,
  radii,
  setDefaultSnoozeMinutesPreference,
  setThemeModePreference,
  spacing,
  THEME_MODE_META_KEY,
  THEME_MODES,
  ThemeProvider,
  useTheme,
};
