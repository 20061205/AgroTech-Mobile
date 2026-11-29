import { Pressable, Text } from 'react-native';

import { createStyles } from '@/theme';

/** Selectable filter chip. */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const s = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={'Filter: ' + label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [s.chip, selected && s.selected, pressed && s.pressed]}>
      <Text style={[s.label, selected && s.labelSelected]}>{label}</Text>
    </Pressable>
  );
}

const useStyles = createStyles(t => ({
  chip: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.pill,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
  },
  selected: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
  pressed: { opacity: 0.85 },
  label: { ...t.typography.label, fontSize: 14, color: t.colors.textBody },
  labelSelected: { color: t.colors.onPrimary },
}));
