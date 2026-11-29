import { View } from 'react-native';

import { AppText } from '@/components/ui';
import { createStyles } from '@/theme';

import type { OrderStatus } from '../types';

export const orderStatusInfo: Record<OrderStatus, { label: string; help: string; tone: 'pending' | 'active' | 'done' | 'stopped' | 'failed' }> = {
  PLACED: { label: 'Awaiting farmer', help: 'The farmer has not responded yet.', tone: 'pending' },
  ACCEPTED: { label: 'Accepted', help: 'The farmer accepted your order. Arrange pickup or delivery with them.', tone: 'active' },
  FULFILLED: { label: 'Completed', help: 'This order has been fulfilled.', tone: 'done' },
  REJECTED: { label: 'Declined', help: 'The farmer could not accept this order.', tone: 'failed' },
  CANCELLED: { label: 'Cancelled', help: 'This order was cancelled.', tone: 'stopped' },
  EXPIRED: { label: 'Expired', help: 'The farmer did not respond in time.', tone: 'stopped' },
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const s = useStyles();
  const info = orderStatusInfo[status] ?? { label: status, tone: 'stopped' as const };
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
