import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { getMeta, setMeta } from '../repositories/appMetaRepository';
import { createTypography, darkColors, lightColors, radii, spacing } from './tokens';

export const THEME_MODE_META_KEY = 'theme_mode';
export const DEFAULT_SNOOZE_META_KEY = 'default_snooze_minutes';

export const THEME_MODES = {
  LIGHT: 'light',
  DARK: 'dark',
  SYSTEM: 'system',
};

const VALID_THEME_MODES = new Set(Object.values(THEME_MODES));

export async function getThemeModePreference(db) {
  if (!db) {
    return THEME_MODES.SYSTEM;
  }
  const record = await getMeta(db, THEME_MODE_META_KEY);
  const value = record?.value;
  return VALID_THEME_MODES.has(value) ? value : THEME_MODES.SYSTEM;
}

export async function setThemeModePreference(db, mode) {
  const normalized = VALID_THEME_MODES.has(mode) ? mode : THEME_MODES.SYSTEM;
  if (db) {
    await setMeta(db, THEME_MODE_META_KEY, normalized);
  }
  return normalized;
}

export async function getDefaultSnoozeMinutesPreference(db) {
  if (!db) {
    return 15;
  }
  const record = await getMeta(db, DEFAULT_SNOOZE_META_KEY);
  const parsed = Number.parseInt(record?.value ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 15;
}

export async function setDefaultSnoozeMinutesPreference(db, minutes) {
  const normalized = Number.isFinite(minutes) && minutes > 0 ? Math.round(minutes) : 15;
  if (db) {
    await setMeta(db, DEFAULT_SNOOZE_META_KEY, String(normalized));
  }
  return normalized;
}

const ThemeContext = createContext({
  themeMode: THEME_MODES.SYSTEM,
  isDark: false,
  colors: lightColors,
  typography: createTypography(lightColors, false),
  spacing,
  radii,
  fontsLoaded: false,
  setThemeMode: async () => {},
});

export function ThemeProvider({ children, db = null, fontsLoaded = false }) {
  const systemScheme = useColorScheme();
  const [themeMode, setThemeModeState] = useState(THEME_MODES.SYSTEM);

  useEffect(() => {
    let active = true;
    if (!db) {
      return undefined;
    }
    getThemeModePreference(db)
      .then((savedMode) => {
        if (active) {
          setThemeModeState(savedMode);
        }
      })
      .catch(() => {
        // Fallback to system theme if meta lookup fails.
      });
    return () => {
      active = false;
    };
  }, [db]);

  const setThemeMode = useCallback(
    async (nextMode) => {
      const normalized = VALID_THEME_MODES.has(nextMode) ? nextMode : THEME_MODES.SYSTEM;
      setThemeModeState(normalized);
      if (db) {
        await setThemeModePreference(db, normalized).catch(() => {});
      }
    },
    [db]
  );

  const isDark =
    themeMode === THEME_MODES.DARK ||
    (themeMode === THEME_MODES.SYSTEM && systemScheme === 'dark');

  const value = useMemo(() => {
    const colors = isDark ? darkColors : lightColors;
    const typography = createTypography(colors, fontsLoaded);
    return {
      themeMode,
      isDark,
      colors,
      typography,
      spacing,
      radii,
      fontsLoaded,
      setThemeMode,
    };
  }, [themeMode, isDark, fontsLoaded, setThemeMode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
