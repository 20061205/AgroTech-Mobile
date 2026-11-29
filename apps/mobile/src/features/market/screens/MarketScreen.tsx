import { useMutation, useQuery } from '@apollo/client/react';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { Button, EmptyState, ErrorState, InlineMessage, LoadingState, Screen, SectionHeader } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { requestId } from '@/lib/request-id';

import { ListingCard } from '../components/ListingCard';
import { PriceCard } from '../components/PriceCard';
import { LISTINGS, MARKET, PLACE_ORDER } from '../operations';
import type { Listing } from '../types';

type Message = { text: string; tone: 'success' | 'error' };

export function MarketScreen() {
  const prices = useQuery(MARKET);
  const listings = useQuery(LISTINGS);
  const [placeOrder] = useMutation(PLACE_ORDER);
  const [orderingId, setOrderingId] = useState<string | null>(null);
  const [message, setMessage] = useState<Message | null>(null);

  async function order(item: Listing) {
    setOrderingId(item.id);
    try {
      await placeOrder({ variables: { input: { listingId: item.id, quantityKg: 1, clientMutationId: requestId() } } });
      await listings.refetch();
      setMessage({ text: 'Order placed. The farmer can now accept it.', tone: 'success' });
    } catch (e) {
      setMessage({ text: errorMessage(e, 'Could not place order.'), tone: 'error' });
    } finally {
      setOrderingId(null);
    }
  }

  function confirmOrder(item: Listing) {
    Alert.alert('Place order', 'Reserve 1 ' + item.unit + ' of ' + item.title + ' for LKR ' + item.pricePerKg + '?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Confirm', onPress: () => void order(item) },
    ]);
  }

  const priceList = prices.data?.marketPrices ?? [];
  const listingList = listings.data?.listings ?? [];

  return (
    <Screen>
      {message && <InlineMessage text={message.text} tone={message.tone} onDismiss={() => setMessage(null)} />}

      <SectionHeader
        first
        title="Market prices"
        subtitle="Official observations are separate from farmer listing prices and show their observation date."
      />
      {prices.loading && <LoadingState />}
      {prices.error && <ErrorState text="Market observations could not be loaded." onRetry={() => void prices.refetch()} />}
      {priceList.map(price => <PriceCard key={price.id} price={price} />)}
      {!prices.loading && !prices.error && !priceList.length && <EmptyState text="No authorized market observations are available yet." />}

      <SectionHeader title="Harvest listings" />
      <Button label="Publish harvest listing" icon="add" onPress={() => router.push('/listing/new')} />
      {listings.loading && <LoadingState />}
      {listings.error && <ErrorState text="Harvest listings could not be loaded." onRetry={() => void listings.refetch()} />}
      {listingList.map(item => (
        <ListingCard key={item.id} listing={item} ordering={orderingId === item.id} onOrder={() => confirmOrder(item)} />
      ))}
      {!listings.loading && !listings.error && !listingList.length && <EmptyState text="No harvest listings yet." />}
    </Screen>
  );
}
