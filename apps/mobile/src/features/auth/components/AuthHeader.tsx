import { View } from 'react-native';

import { AppText, BrandMark } from '@/components/ui';
import { createStyles } from '@/theme';

export function AuthHeader({ title, subtitle }: { title: string; subtitle: string }) {
  const s = useStyles();
  return (
    <View style={s.root}>
      <View style={s.logo}>
        <BrandMark size={64} />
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
  logo: { marginBottom: t.spacing.md },
  brand: { fontWeight: '900', fontSize: 20, letterSpacing: 2, color: t.colors.text },
  title: { marginTop: t.spacing.xxl },
}));
