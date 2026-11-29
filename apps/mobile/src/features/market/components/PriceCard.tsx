import { AppText, Card } from '@/components/ui';
import { createStyles } from '@/theme';

import type { MarketPrice } from '../types';

export function PriceCard({ price }: { price: MarketPrice }) {
  const s = useStyles();
  return (
    <Card variant="subtle" style={s.card}>
      <AppText variant="cardTitle" style={s.title}>{price.marketId}{price.grade ? ' · ' + price.grade : ''}</AppText>
      <AppText variant="price" style={s.price}>
        {price.average == null ? 'Price unavailable' : price.currency + ' ' + price.average + ' / ' + price.unit}
      </AppText>
      <AppText variant="muted">Observed {new Date(price.observationDate).toLocaleDateString()}</AppText>
    </Card>
  );
}

const useStyles = createStyles(t => ({
  card: { marginTop: t.spacing.sm + 2 },
  title: { marginBottom: t.spacing.xs },
  price: { marginBottom: t.spacing.xs },
}));
