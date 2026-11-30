import { Linking, Pressable, View } from 'react-native';

import { Icon } from '@/components/navigation/Icon';
import { AppText, Button, Card, InlineMessage, Tag } from '@/components/ui';
import { formatMinor, formatQuantity } from '@/lib/format';
import { createStyles, useTheme } from '@/theme';

import type { Order } from '../types';
import { ListingThumb } from './ListingThumb';
import { OrderStatusBadge, statusInfo } from './OrderStatusBadge';

type Props = {
  order: Order;
  onAccept: () => void;
  onDecline: () => void;
  onFulfil: () => void;
  busy: boolean;
  pendingAction: 'accept' | 'fulfil' | null;
  error?: string;
  onDismissError: () => void;
};

/** An order on one of the farmer's listings, with the actions allowed in its current status. */
export function IncomingOrderCard({ order, onAccept, onDecline, onFulfil, busy, pendingAction, error, onDismissError }: Props) {
  const s = useStyles();
  const t = useTheme();
  const { listing } = order;
  const ordered = new Date(order.createdAt);
  const info = statusInfo(order.status, 'farmer');

  return (
    <Card style={s.card}>
      <View style={s.top}>
        <ListingThumb uri={listing.images?.[0]} size={52} />
        <View style={s.heading}>
          <Tag label={listing.cropType} />
          <AppText variant="cardTitle" numberOfLines={1}>{listing.title}</AppText>
          <OrderStatusBadge status={order.status} perspective="farmer" />
        </View>
      </View>

      <View style={s.details}>
        <View style={s.row}>
          <Icon name="account" size={16} color={t.colors.textMeta} />
          <AppText variant="label" style={s.flex} numberOfLines={1}>{order.buyerName || 'Buyer'}</AppText>
        </View>
        {order.buyerEmail && (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={'Email ' + (order.buyerName || 'the buyer')}
            onPress={() => void Linking.openURL('mailto:' + order.buyerEmail)}
            style={s.row}>
            <Icon name="mail" size={16} color={t.colors.primary} />
            <AppText style={s.email} numberOfLines={1}>{order.buyerEmail}</AppText>
          </Pressable>
        )}
        <View style={s.amounts}>
          <AppText variant="muted">
            {formatQuantity(order.quantityKg)} {listing.unit} × {formatMinor(order.unitPriceMinor, order.currency)}
          </AppText>
          <AppText style={s.total}>{formatMinor(order.totalMinor, order.currency)}</AppText>
        </View>
        <View style={s.row}>
          <Icon name="clock" size={14} color={t.colors.textMeta} />
          <AppText variant="caption">
            Ordered {Number.isNaN(ordered.getTime()) ? '' : ordered.toLocaleDateString() + ' ' + ordered.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </AppText>
        </View>
        <AppText variant="caption">{info.help}</AppText>
        {order.status === 'REJECTED' && order.decisionReason && <AppText variant="caption">Your reason: {order.decisionReason}</AppText>}
      </View>

      {error && <InlineMessage text={error} tone="error" onDismiss={onDismissError} />}

      {order.status === 'PLACED' && (
        <View style={s.actions}>
          <Button label="Decline" variant="outline" disabled={busy} onPress={onDecline} style={s.action} />
          <Button label="Accept" icon="success" loading={pendingAction === 'accept'} disabled={busy} onPress={onAccept} style={s.action} />
        </View>
      )}
      {order.status === 'ACCEPTED' && (
        <Button label="Mark as fulfilled" icon="success" loading={pendingAction === 'fulfil'} disabled={busy} onPress={onFulfil} style={s.single} />
      )}
    </Card>
  );
}

const useStyles = createStyles(t => ({
  card: { marginTop: t.spacing.md },
  top: { flexDirection: 'row', gap: t.spacing.md },
  heading: { flex: 1, gap: 3 },
  details: { marginTop: t.spacing.md, paddingTop: t.spacing.md, borderTopWidth: 1, borderTopColor: t.colors.border, gap: t.spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  flex: { flex: 1 },
  email: { flex: 1, color: t.colors.primary, fontWeight: '700' },
  amounts: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  total: { ...t.typography.label, fontSize: 16, color: t.colors.price },
  actions: { flexDirection: 'row', gap: t.spacing.sm, marginTop: t.spacing.md },
  action: { flex: 1 },
  single: { marginTop: t.spacing.md },
}));
