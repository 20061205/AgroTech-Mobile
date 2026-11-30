import { useQuery } from '@apollo/client/react';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView } from 'react-native';

import { Chip, EmptyState, ErrorState, LoadingState, Screen, SectionHeader } from '@/components/ui';
import { formatMinor, formatQuantity } from '@/lib/format';
import { createStyles } from '@/theme';

import { IncomingOrderCard } from '../components/IncomingOrderCard';
import { INCOMING_ORDERS } from '../operations';
import { CLOSED_STATUSES, type Order, type OrderStatus } from '../types';
import { useOrderTransition } from '../use-order-transition';

type Filter = 'new' | 'toFulfil' | 'completed' | 'closed';

const filters: { key: Filter; label: string; statuses: OrderStatus[]; empty: string }[] = [
  { key: 'new', label: 'New', statuses: ['PLACED'], empty: 'No new orders. New orders on your listings appear here.' },
  { key: 'toFulfil', label: 'To fulfil', statuses: ['ACCEPTED'], empty: 'Nothing to fulfil right now.' },
  { key: 'completed', label: 'Completed', statuses: ['FULFILLED'], empty: 'No completed orders yet.' },
  { key: 'closed', label: 'Closed', statuses: CLOSED_STATUSES, empty: 'No declined or cancelled orders.' },
];

/** Orders on the farmer's own listings: accept or decline new ones, then mark them fulfilled. */
export function IncomingOrdersScreen() {
  const s = useStyles();
  const orders = useQuery(INCOMING_ORDERS, { fetchPolicy: 'cache-and-network' });
  const transition = useOrderTransition();
  const [refreshing, setRefreshing] = useState(false);
  const [chosen, setChosen] = useState<Filter | null>(null);

  const list = orders.data?.incomingOrders ?? [];
  const count = (statuses: OrderStatus[]) => list.filter(order => statuses.includes(order.status)).length;
  // Until the farmer picks a filter, open on whatever needs attention first.
  const active: Filter = chosen ?? (count(['PLACED']) > 0 ? 'new' : count(['ACCEPTED']) > 0 ? 'toFulfil' : 'new');
  const current = filters.find(f => f.key === active)!;
  const visible = list.filter(order => current.statuses.includes(order.status));

  async function refresh() {
    setRefreshing(true);
    await orders.refetch().catch(() => undefined);
    setRefreshing(false);
  }

  const summary = (order: Order) =>
    formatQuantity(order.quantityKg) + ' ' + order.listing.unit + ' of ' + order.listing.title + ' for ' + formatMinor(order.totalMinor, order.currency);

  function accept(order: Order) {
    Alert.alert(
      'Accept order',
      'Accept ' + summary(order) + ' from ' + (order.buyerName || 'this buyer') + '? They will see your exact pickup location.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Accept', onPress: () => void transition.run(order.id, 'ACCEPTED') },
      ],
    );
  }

  function fulfil(order: Order) {
    Alert.alert('Mark as fulfilled', 'Has ' + (order.buyerName || 'the buyer') + ' collected ' + summary(order) + '?', [
      { text: 'Not yet', style: 'cancel' },
      { text: 'Yes, fulfilled', onPress: () => void transition.run(order.id, 'FULFILLED') },
    ]);
  }

  return (
    <Screen onRefresh={() => void refresh()} refreshing={refreshing}>
      <SectionHeader first title="Incoming orders" subtitle="Orders buyers placed on your harvest listings. Pull down to check for new ones." />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipScroll} contentContainerStyle={s.chips}>
        {filters.map(filter => {
          const n = count(filter.statuses);
          return <Chip key={filter.key} label={filter.label + (n ? ` (${n})` : '')} selected={active === filter.key} onPress={() => setChosen(filter.key)} />;
        })}
      </ScrollView>

      {orders.loading && !list.length && <LoadingState label="Loading orders" />}
      {orders.error && <ErrorState text="Incoming orders could not be loaded." onRetry={() => void orders.refetch()} />}
      {!orders.loading && !orders.error && !visible.length && <EmptyState text={current.empty} />}

      {visible.map(order => (
        <IncomingOrderCard
          key={order.id}
          order={order}
          onAccept={() => accept(order)}
          onDecline={() => router.push({ pathname: '/order/[id]/decline', params: { id: order.id } })}
          onFulfil={() => fulfil(order)}
          busy={transition.isBusy(order.id)}
          pendingAction={transition.isPending(order.id, 'ACCEPTED') ? 'accept' : transition.isPending(order.id, 'FULFILLED') ? 'fulfil' : null}
          error={transition.errorFor(order.id)}
          onDismissError={() => transition.clearError(order.id)}
        />
      ))}
    </Screen>
  );
}

const useStyles = createStyles(t => ({
  chipScroll: { marginTop: t.spacing.md, marginHorizontal: -t.spacing.xl },
  chips: { gap: t.spacing.sm, paddingHorizontal: t.spacing.xl },
}));
