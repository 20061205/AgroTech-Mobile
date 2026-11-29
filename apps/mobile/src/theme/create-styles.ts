import { StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';

import { themes, useTheme, type Theme } from './use-theme';

type Styles = { [name: string]: ViewStyle | TextStyle | ImageStyle };

/**
 * Builds a themed style hook. Style sheets are created once per color scheme at module load,
 * so components get stable style objects and re-render only when the scheme changes.
 *
 * const useStyles = createStyles(t => ({ root: { backgroundColor: t.colors.surface } }));
 */
export function createStyles<S extends Styles>(factory: (theme: Theme) => S) {
  const sheets = {
    light: StyleSheet.create(factory(themes.light)),
    dark: StyleSheet.create(factory(themes.dark)),
  };
  return function useStyles(): Readonly<S> {
    return sheets[useTheme().scheme];
  };
}
