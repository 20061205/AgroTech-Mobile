import type { ReactNode } from 'react';
import { View } from 'react-native';

import { createStyles } from '@/theme';

import { AppText } from './AppText';

type Props = { title: string; subtitle?: string; action?: ReactNode; first?: boolean };

export function SectionHeader({ title, subtitle, action, first }: Props) {
  const s = useStyles();
  return (
    <View style={[s.root, first && s.first]}>
      <View style={s.row}>
        <AppText variant="title" style={s.title} accessibilityRole="header">{title}</AppText>
        {action}
      </View>
      {subtitle && <AppText variant="muted">{subtitle}</AppText>}
    </View>
  );
}

const useStyles = createStyles(t => ({
  root: { marginTop: t.spacing.xxl, marginBottom: t.spacing.xs },
  first: { marginTop: 0 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.spacing.md },
  title: { flexShrink: 1, marginBottom: t.spacing.xs },
}));
