import { View } from 'react-native';

import { Icon } from '@/components/navigation/Icon';
import { AppText, Card, Tag } from '@/components/ui';
import { formatMoney, timeAgo } from '@/lib/format';
import { createStyles, useTheme } from '@/theme';

import type { Listing } from '../types';
import { ListingThumb } from './ListingThumb';
import { StockBar } from './StockBar';

type Props = { listing: Listing; isOwn?: boolean; onPress: () => void };

/** Harvest listing summary. Tapping it opens the listing sheet with ordering. */
export function ListingCard({ listing, isOwn, onPress }: Props) {
  const s = useStyles();
  const t = useTheme();
  const age = timeAgo(listing.createdAt);
  return (
    <Card onPress={onPress} accessibilityLabel={'View listing: ' + listing.title} style={s.card}>
      <View style={s.top}>
        <ListingThumb uri={listing.images[0]} />
        <View style={s.heading}>
          <View style={s.metaRow}>
            <Tag label={listing.cropType} />
            {age && <AppText variant="caption">{age}</AppText>}
          </View>
          <AppText variant="cardTitle" numberOfLines={1}>{listing.title}</AppText>
          {!!listing.description && <AppText variant="muted" numberOfLines={2}>{listing.description}</AppText>}
        </View>
      </View>

      <View style={s.priceRow}>
        <View>
          <AppText style={s.price}>{formatMoney(listing.pricePerKg)}</AppText>
          <AppText variant="caption">per {listing.unit}</AppText>
        </View>
        <StockBar available={listing.availableQuantityKg} total={listing.totalQuantityKg} unit={listing.unit} />
      </View>

      <View style={s.footer}>
        <Icon name="location" size={16} color={t.colors.textMeta} />
        <AppText variant="caption" numberOfLines={1} style={s.location}>
          {listing.address || 'Location not provided'}
        </AppText>
        {isOwn ? <Tag label="Your listing" chip /> : <Icon name="chevronRight" size={16} color={t.colors.textMuted} />}
      </View>
    </Card>
  );
}

const useStyles = createStyles(t => ({
  card: { marginTop: t.spacing.md },
  top: { flexDirection: 'row', gap: t.spacing.md },
  heading: { flex: 1, gap: 2 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: t.spacing.md,
    paddingTop: t.spacing.md,
    borderTopWidth: 1,
    borderTopColor: t.colors.border,
  },
  price: { ...t.typography.subtitle, color: t.colors.price },
  footer: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs + 2, marginTop: t.spacing.md },
  location: { flex: 1 },
}));
