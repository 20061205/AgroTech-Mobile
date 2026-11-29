import { useQuery } from '@apollo/client/react';
import { router } from 'expo-router';
import { useState } from 'react';

import { Button, EmptyState, ErrorState, LoadingState, Screen, SectionHeader } from '@/components/ui';
import { useSession } from '@/features/auth/session';

import { ListingCard } from '../components/ListingCard';
import { PriceCard } from '../components/PriceCard';
import { LISTINGS, MARKET } from '../operations';

export function MarketScreen() {
  const { user } = useSession();
  const prices = useQuery(MARKET);
  const listings = useQuery(LISTINGS, { fetchPolicy: 'cache-and-network' });
  const [refreshing, setRefreshing] = useState(false);

  async function refresh() {
    setRefreshing(true);
    await Promise.allSettled([prices.refetch(), listings.refetch()]);
    setRefreshing(false);
  }

  const priceList = prices.data?.marketPrices ?? [];
  const listingList = listings.data?.listings ?? [];

  return (
    <Screen onRefresh={() => void refresh()} refreshing={refreshing}>
      <SectionHeader
        first
        title="Market prices"
        subtitle="Official observations are separate from farmer listing prices and show their observation date."
      />
      {prices.loading && <LoadingState />}
      {prices.error && <ErrorState text="Market observations could not be loaded." onRetry={() => void prices.refetch()} />}
      {priceList.map(price => <PriceCard key={price.id} price={price} />)}
      {!prices.loading && !prices.error && !priceList.length && <EmptyState text="No authorized market observations are available yet." />}

      <SectionHeader title="Harvest listings" subtitle="Tap a listing to see details and place an order." />
      <Button label="Publish harvest listing" icon="add" onPress={() => router.push('/listing/new')} />
      {listings.loading && !listingList.length && <LoadingState />}
      {listings.error && <ErrorState text="Harvest listings could not be loaded." onRetry={() => void listings.refetch()} />}
      {listingList.map(item => (
        <ListingCard
          key={item.id}
          listing={item}
          isOwn={!!user && item.farmerId === user.id}
          onPress={() => router.push({ pathname: '/listing/[id]', params: { id: item.id } })}
        />
      ))}
      {!listings.loading && !listings.error && !listingList.length && <EmptyState text="No harvest listings yet." />}
    </Screen>
  );
}
