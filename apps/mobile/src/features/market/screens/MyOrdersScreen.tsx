import { useQuery } from '@apollo/client/react';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { Button, EmptyState, ErrorState, LoadingState, Screen, SectionHeader } from '@/components/ui';
import { formatQuantity } from '@/lib/format';

import { OrderCard } from '../components/OrderCard';
import { MY_ORDERS } from '../operations';
import type { Order } from '../types';
import { useOrderTransition } from '../use-order-transition';

/** Orders the signed-in user has placed as a buyer, newest first. */
export function MyOrdersScreen() {
  // Always revalidate: orders change when farmers accept or fulfil them.
  const orders = useQuery(MY_ORDERS, { fetchPolicy: 'cache-and-network' });
  const transition = useOrderTransition();
  const [refreshing, setRefreshing] = useState(false);
  const list = orders.data?.myOrders ?? [];

  async function refresh() {
    setRefreshing(true);
    await orders.refetch().catch(() => undefined);
    setRefreshing(false);
  }

  function confirmCancel(order: Order) {
    Alert.alert(
      'Cancel order',
      'Cancel your order for ' + formatQuantity(order.quantityKg) + ' ' + order.listing.unit + ' of ' + order.listing.title + '?',
      [
        { text: 'Keep order', style: 'cancel' },
        { text: 'Cancel order', style: 'destructive', onPress: () => void transition.run(order.id, 'CANCELLED') },
      ],
    );
  }

  return (
    <Screen onRefresh={() => void refresh()} refreshing={refreshing}>
      <SectionHeader first title="My orders" subtitle="Harvest you ordered from other farmers. Pull down to check for updates." />
      {orders.loading && !list.length && <LoadingState label="Loading orders" />}
      {orders.error && <ErrorState text="Your orders could not be loaded." onRetry={() => void orders.refetch()} />}
      {!orders.loading && !orders.error && !list.length && (
        <>
          <EmptyState text="You have not placed any orders yet." />
          <Button label="Browse harvest listings" icon="market" variant="outline" onPress={() => router.push('/market')} style={{ marginTop: 16 }} />
        </>
      )}
      {list.map(order => (
        <OrderCard
          key={order.id}
          order={order}
          onCancel={() => confirmCancel(order)}
          cancelling={transition.isPending(order.id, 'CANCELLED')}
          error={transition.errorFor(order.id)}
          onDismissError={() => transition.clearError(order.id)}
        />
      ))}
    </Screen>
  );
}
