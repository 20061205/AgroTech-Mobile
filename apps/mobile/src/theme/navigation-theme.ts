import { DarkTheme, DefaultTheme } from 'expo-router';

import type { Theme } from './use-theme';

export type NavigationTheme = typeof DefaultTheme;

/** Maps the app palette onto the navigation theme used by stacks, headers and the drawer. */
export function navigationTheme(theme: Theme): NavigationTheme {
  const base = theme.scheme === 'dark' ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: theme.colors.primary,
      background: theme.colors.background,
      card: theme.colors.surface,
      text: theme.colors.text,
      border: theme.colors.border,
      notification: theme.colors.primary,
    },
  };
}
