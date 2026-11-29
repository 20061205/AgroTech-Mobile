import { View } from 'react-native';

import { AppText, Card } from '@/components/ui';
import { formatMoney, formatQuantity } from '@/lib/format';
import { createStyles } from '@/theme';

import type { Listing } from '../types';

/** Compact harvest listing preview (no order action). */
export function ListingSummary({ listing, onPress }: { listing: Listing; onPress: () => void }) {
  const s = useStyles();
  return (
    <Card onPress={onPress} accessibilityLabel={'Harvest listing: ' + listing.title} style={s.card}>
      <View style={s.row}>
        <View style={s.text}>
          <AppText variant="tag">{listing.cropType}</AppText>
          <AppText variant="label" numberOfLines={1}>{listing.title}</AppText>
          <AppText variant="caption" numberOfLines={1}>
            {formatQuantity(listing.availableQuantityKg)} {listing.unit} available{listing.address ? ' · ' + listing.address : ''}
          </AppText>
        </View>
        <AppText variant="price">{formatMoney(listing.pricePerKg)}/{listing.unit}</AppText>
      </View>
    </Card>
  );
}

const useStyles = createStyles(t => ({
  card: { marginTop: t.spacing.sm + 2, paddingVertical: t.spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  text: { flex: 1, gap: 2 },
}));
