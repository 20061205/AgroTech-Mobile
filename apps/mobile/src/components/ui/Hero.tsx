import { View } from 'react-native';

import { createStyles } from '@/theme';

import { AppText } from './AppText';

/** Highlighted banner block with an eyebrow, title and body. */
export function Hero({ eyebrow, title, body }: { eyebrow: string; title: string; body: string }) {
  const s = useStyles();
  return (
    <View style={s.hero}>
      <AppText style={s.eyebrow}>{eyebrow}</AppText>
      <AppText style={s.title}>{title}</AppText>
      <AppText style={s.body}>{body}</AppText>
    </View>
  );
}

const useStyles = createStyles(t => ({
  hero: { backgroundColor: t.colors.heroBackground, borderRadius: t.radius.xl, padding: t.spacing.xl + 2 },
  eyebrow: { ...t.typography.eyebrow, color: t.colors.heroEyebrow },
  title: { ...t.typography.display, color: t.colors.heroTitle, marginTop: t.spacing.sm },
  body: { ...t.typography.body, color: t.colors.heroBody, marginTop: t.spacing.sm + 2 },
}));
