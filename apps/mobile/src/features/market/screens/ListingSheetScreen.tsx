import { useMutation, useQuery } from '@apollo/client/react';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { Icon } from '@/components/navigation/Icon';
import { AppText, Button, Card, EmptyState, InlineMessage, LoadingState, QuantityStepper, Screen, Tag } from '@/components/ui';
import { useSession } from '@/features/auth/session';
import { errorMessage } from '@/lib/errors';
import { formatMinor, formatMoney, formatQuantity, timeAgo } from '@/lib/format';
import { requestId } from '@/lib/request-id';
import { createStyles, useTheme } from '@/theme';

import { StockBar } from '../components/StockBar';
import { LISTINGS, PLACE_ORDER } from '../operations';
import type { Listing } from '../types';

type Placed = { quantityKg: number; totalMinor: number; currency: string };

/** Bottom sheet with listing details and the order form. */
export function ListingSheetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useSession();
  // Listings are already cached by the market list, so the sheet opens instantly.
  const listings = useQuery(LISTINGS);
  const listing = listings.data?.listings.find(item => item.id === id);

  if (!listing) {
    return (
      <Screen>
        {listings.loading ? (
          <LoadingState label="Loading listing" />
        ) : (
          <>
            <EmptyState text="This listing is no longer available." />
            <Button label="Close" variant="outline" onPress={() => router.back()} style={{ marginTop: 16 }} />
          </>
        )}
      </Screen>
    );
  }
  return <ListingDetails listing={listing} isOwn={!!user && listing.farmerId === user.id} />;
}

function ListingDetails({ listing, isOwn }: { listing: Listing; isOwn: boolean }) {
  const s = useStyles();
  const t = useTheme();
  const available = listing.availableQuantityKg;
  const [quantity, setQuantity] = useState(String(Math.min(1, available)));
  // One request ID per attempted quantity: retrying after a dropped connection cannot create a second order.
  const [mutationId, setMutationId] = useState(requestId);
  const [error, setError] = useState('');
  const [placed, setPlaced] = useState<Placed | null>(null);
  const [placeOrder, { loading }] = useMutation(PLACE_ORDER, {
    refetchQueries: ['Listings', 'MyOrders'],
    awaitRefetchQueries: true,
  });

  const amount = Number(quantity);
  const validAmount = Number.isFinite(amount) && amount > 0 && amount <= available;
  const total = validAmount ? listing.pricePerKg * amount : 0;
  const age = timeAgo(listing.createdAt);

  function changeQuantity(value: string) {
    setQuantity(value);
    setMutationId(requestId());
    setError('');
  }

  async function submit() {
    try {
      const result = await placeOrder({ variables: { input: { listingId: listing.id, quantityKg: amount, clientMutationId: mutationId } } });
      const order = result.data?.placeOrder;
      if (order) setPlaced({ quantityKg: order.quantityKg, totalMinor: order.totalMinor, currency: order.currency });
      setMutationId(requestId());
    } catch (e) {
      setError(errorMessage(e, 'Could not place the order.'));
    }
  }

  function confirm() {
    if (!validAmount) {
      setError('Enter a quantity between 0 and ' + formatQuantity(available) + ' ' + listing.unit + '.');
      return;
    }
    Alert.alert(
      'Place order',
      'Order ' + formatQuantity(amount) + ' ' + listing.unit + ' of ' + listing.title + ' for ' + formatMoney(total) + '?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Place order', onPress: () => void submit() },
      ],
    );
  }

  if (placed) {
    return (
      <Screen>
        <View style={s.success}>
          <Icon name="success" size={56} color={t.colors.primary} />
          <AppText variant="title" style={s.center}>Order placed</AppText>
          <AppText variant="muted" style={s.center}>
            {formatQuantity(placed.quantityKg)} {listing.unit} of {listing.title} · {formatMinor(placed.totalMinor, placed.currency)}
          </AppText>
          <AppText variant="muted" style={s.center}>The farmer will review your order. You can follow it in My orders.</AppText>
        </View>
        <Button
          label="View my orders"
          icon="orders"
          onPress={() => {
            router.back();
            router.push('/orders');
          }}
        />
        <Button label="Done" variant="outline" onPress={() => router.back()} style={s.secondary} />
      </Screen>
    );
  }

  return (
    <Screen keyboard>
      {listing.images[0] && <Image source={{ uri: listing.images[0] }} style={s.photo} contentFit="cover" accessibilityLabel={listing.title} />}
      <View style={s.metaRow}>
        <Tag label={listing.cropType} />
        {age && <AppText variant="caption">Listed {age.toLowerCase()}</AppText>}
      </View>
      <AppText variant="title" accessibilityRole="header">{listing.title}</AppText>

      <View style={s.priceRow}>
        <View>
          <AppText style={s.price}>{formatMoney(listing.pricePerKg)}</AppText>
          <AppText variant="caption">per {listing.unit}</AppText>
        </View>
        <StockBar available={available} total={listing.totalQuantityKg} unit={listing.unit} />
      </View>

      <View style={s.location}>
        <Icon name="location" size={18} color={t.colors.textMeta} />
        <AppText style={s.flex}>{listing.address || 'Location not provided'}</AppText>
      </View>

      {!!listing.description && (
        <View style={s.section}>
          <AppText variant="label">About this harvest</AppText>
          <AppText style={s.description}>{listing.description}</AppText>
        </View>
      )}

      {isOwn ? (
        <InlineMessage text="This is your listing. Other farmers and buyers can order it from the market." />
      ) : available <= 0 ? (
        <InlineMessage text="This harvest is sold out." tone="error" />
      ) : (
        <Card variant="muted" style={s.orderCard}>
          <AppText variant="subtitle">Order</AppText>
          <AppText variant="caption" style={s.hint}>Up to {formatQuantity(available)} {listing.unit} available</AppText>
          <QuantityStepper value={quantity} onChange={changeQuantity} min={Math.min(1, available)} max={available} unit={listing.unit} />
          <View style={s.totalRow}>
            <AppText variant="muted">Total</AppText>
            <AppText style={s.total}>{validAmount ? formatMoney(total) : '—'}</AppText>
          </View>
          {!!error && <InlineMessage text={error} tone="error" onDismiss={() => setError('')} />}
          <Button label="Place order" icon="basket" loading={loading} disabled={!validAmount} onPress={confirm} style={s.orderButton} />
        </Card>
      )}
    </Screen>
  );
}

const useStyles = createStyles(t => ({
  photo: { width: '100%', height: 180, borderRadius: t.radius.lg, marginBottom: t.spacing.lg, backgroundColor: t.colors.border },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: t.spacing.sm },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: t.spacing.lg },
  price: { ...t.typography.title, color: t.colors.price },
  location: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm, marginTop: t.spacing.lg },
  flex: { flex: 1 },
  section: { marginTop: t.spacing.lg, paddingTop: t.spacing.lg, borderTopWidth: 1, borderTopColor: t.colors.border },
  description: { marginTop: t.spacing.xs },
  orderCard: { marginTop: t.spacing.xl },
  hint: { marginTop: 2, marginBottom: t.spacing.md },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: t.spacing.lg },
  total: { ...t.typography.subtitle, color: t.colors.price },
  orderButton: { marginTop: t.spacing.lg },
  success: { alignItems: 'center', gap: t.spacing.sm, paddingVertical: t.spacing.xl },
  center: { textAlign: 'center' },
  secondary: { marginTop: t.spacing.md },
}));
