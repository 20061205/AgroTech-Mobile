import type { ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { createStyles } from '@/theme';

type Props = {
  children: ReactNode;
  variant?: 'default' | 'subtle' | 'muted';
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

export function Card({ children, variant = 'default', onPress, accessibilityLabel, style }: Props) {
  const s = useStyles();
  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        style={({ pressed }) => [s.base, s[variant], pressed && s.pressed, style]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[s.base, s[variant], style]}>{children}</View>;
}

const useStyles = createStyles(t => ({
  base: { borderRadius: t.radius.lg, padding: t.spacing.lg },
  default: { backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.border },
  subtle: { backgroundColor: t.colors.surfaceSubtle },
  muted: { backgroundColor: t.colors.surfaceMuted, borderRadius: t.radius.lg + 2 },
  pressed: { opacity: 0.9 },
}));
