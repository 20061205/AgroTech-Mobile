import { View } from 'react-native';

import { AppText } from '@/components/ui';
import { createStyles } from '@/theme';

import type { OrderStatus } from '../types';

type Tone = 'pending' | 'active' | 'done' | 'stopped' | 'failed';
export type OrderPerspective = 'buyer' | 'farmer';
type StatusInfo = { label: string; help: string; tone: Tone };

/** The same status reads differently for the person who ordered and the farmer who sells. */
export const orderStatusInfo: Record<OrderPerspective, Record<OrderStatus, StatusInfo>> = {
  buyer: {
    PLACED: { label: 'Awaiting farmer', help: 'The farmer has not responded yet. You can still cancel.', tone: 'pending' },
    ACCEPTED: { label: 'Accepted', help: 'The farmer accepted your order. Use the directions below to collect it.', tone: 'active' },
    FULFILLED: { label: 'Completed', help: 'This order has been fulfilled.', tone: 'done' },
    REJECTED: { label: 'Declined', help: 'The farmer could not accept this order. The quantity was returned to the listing.', tone: 'failed' },
    CANCELLED: { label: 'Cancelled', help: 'You cancelled this order.', tone: 'stopped' },
    EXPIRED: { label: 'Expired', help: 'The farmer did not respond in time.', tone: 'stopped' },
  },
  farmer: {
    PLACED: { label: 'New order', help: 'Accept to share your pickup location, or decline to return the quantity to your listing.', tone: 'pending' },
    ACCEPTED: { label: 'To fulfil', help: 'The buyer can now see your pickup location. Mark it fulfilled once they collect.', tone: 'active' },
    FULFILLED: { label: 'Completed', help: 'This order has been fulfilled.', tone: 'done' },
    REJECTED: { label: 'Declined', help: 'You declined this order. The quantity was returned to your listing.', tone: 'failed' },
    CANCELLED: { label: 'Cancelled by buyer', help: 'The buyer cancelled. The quantity was returned to your listing.', tone: 'stopped' },
    EXPIRED: { label: 'Expired', help: 'This order expired before it was accepted.', tone: 'stopped' },
  },
};

export function statusInfo(status: OrderStatus, perspective: OrderPerspective): StatusInfo {
  return orderStatusInfo[perspective][status] ?? { label: status, help: '', tone: 'stopped' };
}

export function OrderStatusBadge({ status, perspective = 'buyer' }: { status: OrderStatus; perspective?: OrderPerspective }) {
  const s = useStyles();
  const info = statusInfo(status, perspective);
  return (
    <View style={[s.badge, s[info.tone]]} accessibilityLabel={'Status: ' + info.label}>
      <AppText style={[s.label, s[`${info.tone}Text`]]}>{info.label}</AppText>
    </View>
  );
}

const useStyles = createStyles(t => ({
  badge: { alignSelf: 'flex-start', borderRadius: t.radius.pill, paddingHorizontal: t.spacing.sm + 2, paddingVertical: 3 },
  label: { ...t.typography.caption, fontWeight: '800' },
  pending: { backgroundColor: t.colors.primarySoft },
  pendingText: { color: t.colors.onPrimarySoft },
  active: { backgroundColor: t.colors.primary },
  activeText: { color: t.colors.onPrimary },
  done: { backgroundColor: t.colors.successBackground },
  doneText: { color: t.colors.successText },
  failed: { backgroundColor: t.colors.dangerBackground },
  failedText: { color: t.colors.dangerText },
  stopped: { backgroundColor: t.colors.surfaceMuted },
  stoppedText: { color: t.colors.textMuted },
}));
