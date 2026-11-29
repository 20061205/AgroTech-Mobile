import { useColorScheme } from 'react-native';

import { darkPalette, lightPalette, type Palette } from './colors';
import { useThemePreference } from './theme-preference';
import { radius, spacing, typography } from './tokens';

export type ColorScheme = 'light' | 'dark';

export type Theme = {
  scheme: ColorScheme;
  colors: Palette;
  spacing: typeof spacing;
  radius: typeof radius;
  typography: typeof typography;
};

export const themes: Record<ColorScheme, Theme> = {
  light: { scheme: 'light', colors: lightPalette, spacing, radius, typography },
  dark: { scheme: 'dark', colors: darkPalette, spacing, radius, typography },
};

/** Active app theme: the user's Light/Dark choice, or the system scheme when set to System. */
export function useTheme(): Theme {
  const { preference } = useThemePreference();
  const system = useColorScheme();
  const scheme = preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;
  return themes[scheme];
}
