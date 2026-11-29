import { Pressable, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/navigation/Icon';
import { createStyles, touchTarget, useTheme, useThemePreference, type ThemePreference } from '@/theme';

const options: { value: ThemePreference; label: string; icon: IconName }[] = [
  { value: 'system', label: 'System', icon: 'themeSystem' },
  { value: 'light', label: 'Light', icon: 'themeLight' },
  { value: 'dark', label: 'Dark', icon: 'themeDark' },
];

/** Segmented control for choosing System, Light or Dark appearance. */
export function ThemeSelector() {
  const s = useStyles();
  const t = useTheme();
  const { preference, setPreference } = useThemePreference();
  return (
    <View style={s.track} accessibilityRole="radiogroup" accessibilityLabel="Appearance">
      {options.map(option => {
        const selected = preference === option.value;
        const color = selected ? t.colors.onPrimarySoft : t.colors.textMuted;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={option.label + ' appearance'}
            onPress={() => setPreference(option.value)}
            style={[s.option, selected && s.selected]}>
            <Icon name={option.icon} size={18} color={color} />
            <Text style={[s.label, { color }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = createStyles(t => ({
  track: {
    flexDirection: 'row',
    backgroundColor: t.colors.surfaceMuted,
    borderRadius: t.radius.md,
    padding: 3,
    marginTop: t.spacing.md,
  },
  option: {
    flex: 1,
    minHeight: touchTarget - 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.xs + 2,
    borderRadius: t.radius.md - 3,
  },
  selected: { backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.border },
  label: { ...t.typography.label, fontSize: 14 },
}));
