import { View } from 'react-native';

import { Icon } from '@/components/navigation/Icon';
import { AppText } from '@/components/ui';
import { createStyles, useTheme } from '@/theme';

export function AuthHeader({ title, subtitle }: { title: string; subtitle: string }) {
  const s = useStyles();
  const t = useTheme();
  return (
    <View style={s.root}>
      <View style={s.logo}>
        <Icon name="leaf" size={30} color={t.colors.onPrimary} />
      </View>
      <AppText style={s.brand}>AGROTECH</AppText>
      <AppText variant="muted">Farmer-first field companion</AppText>
      <AppText variant="title" style={s.title} accessibilityRole="header">{title}</AppText>
      <AppText variant="muted">{subtitle}</AppText>
    </View>
  );
}

const useStyles = createStyles(t => ({
  root: { marginTop: t.spacing.xl, marginBottom: t.spacing.sm },
  logo: {
    width: 56,
    height: 56,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: t.spacing.md,
  },
  brand: { fontWeight: '900', fontSize: 20, letterSpacing: 2, color: t.colors.text },
  title: { marginTop: t.spacing.xxl },
}));
