import { Pressable, Text } from 'react-native';

import { createStyles } from '@/theme';

/** Compact text action, e.g. "See all" next to a section title. */
export function LinkButton({ label, onPress, accessibilityLabel }: { label: string; onPress: () => void; accessibilityLabel?: string }) {
  const s = useStyles();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      hitSlop={12}
      style={({ pressed }) => pressed && s.pressed}>
      <Text style={s.label}>{label} ›</Text>
    </Pressable>
  );
}

const useStyles = createStyles(t => ({
  label: { ...t.typography.label, fontSize: 14, color: t.colors.primary },
  pressed: { opacity: 0.7 },
}));
