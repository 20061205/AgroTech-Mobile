import { Linking, View } from 'react-native';

import { Icon } from '@/components/navigation/Icon';
import { AppText, Button, Card, Tag } from '@/components/ui';
import { formatMinor, formatQuantity } from '@/lib/format';
import { createStyles, useTheme } from '@/theme';

import type { Order } from '../types';
import { ListingThumb } from './ListingThumb';
import { OrderStatusBadge, orderStatusInfo } from './OrderStatusBadge';

export function OrderCard({ order }: { order: Order }) {
  const s = useStyles();
  const t = useTheme();
  const { listing } = order;
  const ordered = new Date(order.createdAt);
  return (
    <Card style={s.card}>
      <View style={s.top}>
        <ListingThumb uri={listing.images?.[0]} size={52} />
        <View style={s.heading}>
          <Tag label={listing.cropType} />
          <AppText variant="cardTitle" numberOfLines={1}>{listing.title}</AppText>
          <OrderStatusBadge status={order.status} />
        </View>
      </View>

      <View style={s.lines}>
        <View style={s.line}>
          <AppText variant="muted">
            {formatQuantity(order.quantityKg)} {listing.unit} × {formatMinor(order.unitPriceMinor, order.currency)}
          </AppText>
          <AppText style={s.total}>{formatMinor(order.totalMinor, order.currency)}</AppText>
        </View>
        <AppText variant="caption">{orderStatusInfo[order.status]?.help}</AppText>
      </View>

      <View style={s.footer}>
        <View style={s.meta}>
          <Icon name="clock" size={14} color={t.colors.textMeta} />
          <AppText variant="caption">{Number.isNaN(ordered.getTime()) ? 'Date unavailable' : ordered.toLocaleDateString()}</AppText>
        </View>
        {!!listing.address && (
          <View style={[s.meta, s.address]}>
            <Icon name="location" size={14} color={t.colors.textMeta} />
            <AppText variant="caption" numberOfLines={1}>{listing.address}</AppText>
          </View>
        )}
      </View>

      {order.pickupLocation && (
        <Button
          label="Get directions to pickup"
          icon="location"
          variant="outline"
          onPress={() => void openDirections(order.pickupLocation!)}
          style={s.directions}
        />
      )}
    </Card>
  );
}

/** Opens Google Maps (app or browser) with directions to the exact pickup point. */
function openDirections({ lat, lng }: { lat: number; lng: number }) {
  return Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`);
}

const useStyles = createStyles(t => ({
  card: { marginTop: t.spacing.md },
  top: { flexDirection: 'row', gap: t.spacing.md },
  heading: { flex: 1, gap: 3 },
  lines: { marginTop: t.spacing.md, paddingTop: t.spacing.md, borderTopWidth: 1, borderTopColor: t.colors.border, gap: t.spacing.xs },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  total: { ...t.typography.label, fontSize: 16, color: t.colors.price },
  footer: { flexDirection: 'row', justifyContent: 'space-between', gap: t.spacing.md, marginTop: t.spacing.md },
  meta: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  address: { flexShrink: 1 },
  directions: { marginTop: t.spacing.md },
}));
