import { Text, type TextProps } from 'react-native';

import { createStyles } from '@/theme';

export type TextVariant = 'display' | 'title' | 'subtitle' | 'cardTitle' | 'body' | 'muted' | 'label' | 'caption' | 'eyebrow' | 'tag' | 'price';

type Props = TextProps & { variant?: TextVariant };

/** Themed text. Pick a variant instead of styling text ad hoc. */
export function AppText({ variant = 'body', style, ...props }: Props) {
  const s = useStyles();
  return <Text {...props} style={[s[variant], style]} />;
}

const useStyles = createStyles(t => ({
  display: { ...t.typography.display, color: t.colors.text },
  title: { ...t.typography.title, color: t.colors.text },
  subtitle: { ...t.typography.subtitle, color: t.colors.text },
  cardTitle: { ...t.typography.cardTitle, color: t.colors.text },
  body: { ...t.typography.body, color: t.colors.textBody },
  muted: { ...t.typography.body, color: t.colors.textMuted },
  label: { ...t.typography.label, color: t.colors.text },
  caption: { ...t.typography.caption, color: t.colors.textMeta },
  eyebrow: { ...t.typography.eyebrow, color: t.colors.accent },
  tag: { ...t.typography.eyebrow, letterSpacing: 0.4, color: t.colors.accent },
  price: { ...t.typography.label, fontSize: 16, color: t.colors.price },
}));
