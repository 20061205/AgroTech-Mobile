import { ActivityIndicator, View } from 'react-native';

import { createStyles, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';

export function LoadingState({ label }: { label?: string }) {
  const s = useStyles();
  const t = useTheme();
  return (
    <View style={s.loading} accessibilityRole="progressbar" accessibilityLabel={label ?? 'Loading'}>
      <ActivityIndicator color={t.colors.primary} />
      {label && <AppText variant="muted">{label}</AppText>}
    </View>
  );
}

export function EmptyState({ text }: { text: string }) {
  const s = useStyles();
  return <AppText variant="muted" style={s.empty}>{text}</AppText>;
}

export function ErrorState({ text, onRetry }: { text: string; onRetry?: () => void }) {
  const s = useStyles();
  return (
    <View style={s.error}>
      <AppText style={s.errorText}>{text}</AppText>
      {onRetry && <Button label="Try again" variant="outline" icon="refresh" onPress={onRetry} style={s.retry} />}
    </View>
  );
}

const useStyles = createStyles(t => ({
  loading: { paddingVertical: t.spacing.xl, alignItems: 'center', gap: t.spacing.sm },
  empty: { fontStyle: 'italic', marginTop: t.spacing.md },
  error: {
    marginTop: t.spacing.md,
    padding: t.spacing.lg,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.dangerBackground,
  },
  errorText: { color: t.colors.dangerText },
  retry: { marginTop: t.spacing.md, alignSelf: 'flex-start' },
}));
