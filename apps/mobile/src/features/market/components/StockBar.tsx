import { View } from 'react-native';

import { AppText } from '@/components/ui';
import { formatQuantity } from '@/lib/format';
import { createStyles } from '@/theme';

/** "45 of 50 kg left" with a thin progress bar. */
export function StockBar({ available, total, unit }: { available: number; total: number; unit: string }) {
  const s = useStyles();
  const ratio = total > 0 ? Math.min(1, Math.max(0, available / total)) : available > 0 ? 1 : 0;
  const soldOut = available <= 0;
  return (
    <View style={s.root}>
      <AppText variant="caption" style={s.label}>
        {soldOut ? 'Sold out' : formatQuantity(available) + ' of ' + formatQuantity(Math.max(total, available)) + ' ' + unit + ' left'}
      </AppText>
      <View style={s.track} accessible={false}>
        <View style={[s.fill, soldOut && s.empty, { width: `${ratio * 100}%` }]} />
      </View>
    </View>
  );
}

const useStyles = createStyles(t => ({
  root: { alignItems: 'flex-end', gap: t.spacing.xs, minWidth: 110 },
  label: { fontWeight: '700' },
  track: { width: 110, height: 6, borderRadius: t.radius.pill, backgroundColor: t.colors.border, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: t.radius.pill, backgroundColor: t.colors.primary },
  empty: { backgroundColor: t.colors.textMuted },
}));
