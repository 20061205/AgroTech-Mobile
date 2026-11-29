import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/components/navigation/Icon';
import { createStyles, touchTarget, useTheme } from '@/theme';

type Variant = 'primary' | 'outline' | 'soft';

type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

export function Button({ label, onPress, variant = 'primary', icon, loading, disabled, style, accessibilityLabel }: Props) {
  const s = useStyles();
  const t = useTheme();
  const inactive = disabled || loading;
  const color = variant === 'primary' ? t.colors.onPrimary : t.colors.onPrimarySoft;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [s.base, s[variant], inactive && s.inactive, pressed && s.pressed, style]}>
      {loading ? (
        <ActivityIndicator color={color} />
      ) : (
        <View style={s.content}>
          {icon && <Icon name={icon} size={18} color={color} />}
          <Text style={[s.label, { color }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

const useStyles = createStyles(t => ({
  base: {
    minHeight: touchTarget,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: t.colors.primary },
  outline: { borderWidth: StyleSheet.hairlineWidth * 2, borderColor: t.colors.primary, backgroundColor: 'transparent' },
  soft: { backgroundColor: t.colors.primarySoft },
  inactive: { opacity: 0.6 },
  pressed: { opacity: 0.85 },
  content: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  label: { ...t.typography.label },
}));
