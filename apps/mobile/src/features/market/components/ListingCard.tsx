import { AppText, Button, Card, Tag } from '@/components/ui';
import { createStyles } from '@/theme';

import type { Listing } from '../types';

export function ListingCard({ listing, onOrder, ordering }: { listing: Listing; onOrder: () => void; ordering?: boolean }) {
  const s = useStyles();
  return (
    <Card style={s.card}>
      <Tag label={listing.cropType} />
      <AppText variant="cardTitle" style={s.title}>{listing.title}</AppText>
      <AppText variant="price" style={s.price}>LKR {listing.pricePerKg} / {listing.unit}</AppText>
      <AppText variant="muted">
        {listing.availableQuantityKg} {listing.unit} available{listing.address ? ' · ' + listing.address : ''}
      </AppText>
      <Button
        label={'Order 1 ' + listing.unit}
        variant="outline"
        loading={ordering}
        onPress={onOrder}
        accessibilityLabel={'Order 1 ' + listing.unit + ' of ' + listing.title}
        style={s.button}
      />
    </Card>
  );
}

const useStyles = createStyles(t => ({
  card: { marginTop: t.spacing.md },
  title: { marginBottom: t.spacing.xs },
  price: { marginBottom: t.spacing.xs },
  button: { marginTop: t.spacing.md },
}));
