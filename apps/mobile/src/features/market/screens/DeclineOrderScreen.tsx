import { useQuery } from '@apollo/client/react';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText, Button, Chip, EmptyState, InlineMessage, Screen, TextField } from '@/components/ui';
import { formatMinor, formatQuantity } from '@/lib/format';
import { createStyles } from '@/theme';

import { INCOMING_ORDERS } from '../operations';
import { useOrderTransition } from '../use-order-transition';

const QUICK_REASONS = ['Sold elsewhere', 'Not enough stock', "Can't meet pickup", 'Other'];
const MAX_REASON = 200;

/** Bottom sheet for declining an order, with an optional reason the buyer will see. */
export function DeclineOrderScreen() {
  const s = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const orders = useQuery(INCOMING_ORDERS);
  const order = orders.data?.incomingOrders.find(o => o.id === id);
  const transition = useOrderTransition();
  const [quick, setQuick] = useState<string | null>(null);
  const [note, setNote] = useState('');

  if (!order) {
    return (
      <Screen>
        <EmptyState text="This order is no longer available." />
        <Button label="Close" variant="outline" onPress={() => router.back()} style={s.close} />
      </Screen>
    );
  }
  if (order.status !== 'PLACED') {
    return (
      <Screen>
        <EmptyState text="This order has already been handled." />
        <Button label="Close" variant="outline" onPress={() => router.back()} style={s.close} />
      </Screen>
    );
  }

  // "Other" only makes sense with a note; otherwise send the quick reason, optionally followed by the note.
  const reason = [quick && quick !== 'Other' ? quick : null, note.trim() || null].filter(Boolean).join('. ').slice(0, MAX_REASON) || null;

  async function decline() {
    if (await transition.run(order!.id, 'REJECTED', reason)) router.back();
  }

  return (
    <Screen keyboard>
      <AppText variant="title" accessibilityRole="header">Decline order</AppText>
      <AppText variant="muted" style={s.summary}>
        {formatQuantity(order.quantityKg)} {order.listing.unit} of {order.listing.title} · {formatMinor(order.totalMinor, order.currency)} from{' '}
        {order.buyerName || 'a buyer'}. The quantity goes back to your listing.
      </AppText>

      <AppText variant="label" style={s.label}>Reason (optional, shown to the buyer)</AppText>
      <View style={s.chips}>
        {QUICK_REASONS.map(option => (
          <Chip key={option} label={option} selected={quick === option} onPress={() => setQuick(quick === option ? null : option)} />
        ))}
      </View>
      <TextField
        multiline
        placeholder="Add a short note for the buyer"
        value={note}
        onChangeText={text => setNote(text.slice(0, MAX_REASON))}
        maxLength={MAX_REASON}
      />
      <AppText variant="caption" style={s.counter}>{note.length}/{MAX_REASON}</AppText>

      {transition.errorFor(order.id) && (
        <InlineMessage text={transition.errorFor(order.id)!} tone="error" onDismiss={() => transition.clearError(order.id)} />
      )}
      <Button label="Decline order" loading={transition.isBusy(order.id)} onPress={() => void decline()} style={s.submit} />
      <Button label="Keep order" variant="outline" disabled={transition.isBusy(order.id)} onPress={() => router.back()} style={s.close} />
    </Screen>
  );
}

const useStyles = createStyles(t => ({
  summary: { marginTop: t.spacing.xs },
  label: { marginTop: t.spacing.xl },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm, marginTop: t.spacing.sm },
  counter: { textAlign: 'right', marginTop: t.spacing.xs },
  submit: { marginTop: t.spacing.lg },
  close: { marginTop: t.spacing.md },
}));
