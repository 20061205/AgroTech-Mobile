import { Pressable, Text } from 'react-native';

import { Icon, type IconName } from '@/components/navigation/Icon';
import { createStyles, touchTarget, useTheme } from '@/theme';

/** Large soft tile for quick actions (e.g. "Take photo", "Market listings"). */
export function ActionTile({ label, icon, onPress }: { label: string; icon?: IconName; onPress: () => void }) {
  const s = useStyles();
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" style={({ pressed }) => [s.tile, pressed && s.pressed]} onPress={onPress}>
      {icon && <Icon name={icon} size={22} color={t.colors.onPrimarySoft} />}
      <Text style={s.label}>{label}</Text>
    </Pressable>
  );
}

const useStyles = createStyles(t => ({
  tile: {
    flex: 1,
    minHeight: touchTarget + 8,
    backgroundColor: t.colors.primarySoft,
    padding: t.spacing.md,
    borderRadius: t.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.xs,
  },
  pressed: { opacity: 0.85 },
  label: { ...t.typography.label, color: t.colors.onPrimarySoft, textAlign: 'center' },
}));
