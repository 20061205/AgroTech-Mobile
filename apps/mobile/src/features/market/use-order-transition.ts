import { useMutation } from '@apollo/client/react';
import { useRef, useState } from 'react';

import { errorMessage } from '@/lib/errors';
import { requestId } from '@/lib/request-id';

import { TRANSITION_ORDER } from './operations';
import type { OrderStatus } from './types';

/**
 * Runs order status changes (accept, decline, fulfil, cancel).
 *
 * Each attempted action keeps the same clientMutationId until it succeeds, so retrying after a dropped
 * connection cannot apply twice; afterwards every list that shows orders or stock is refreshed.
 */
export function useOrderTransition() {
  const [mutate] = useMutation(TRANSITION_ORDER, {
    refetchQueries: ['IncomingOrders', 'MyOrders', 'Listings'],
    awaitRefetchQueries: true,
  });
  const attempts = useRef(new Map<string, string>());
  const [pending, setPending] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function run(orderId: string, status: OrderStatus, reason?: string | null) {
    const key = orderId + ':' + status;
    const clientMutationId = attempts.current.get(key) ?? requestId();
    attempts.current.set(key, clientMutationId);
    setPending(key);
    setErrors(({ [orderId]: _cleared, ...rest }) => rest);
    try {
      await mutate({ variables: { input: { id: orderId, status, reason: reason ?? null, clientMutationId } } });
      attempts.current.delete(key);
      return true;
    } catch (e) {
      setErrors(current => ({ ...current, [orderId]: errorMessage(e, 'The order could not be updated.') }));
      return false;
    } finally {
      setPending(null);
    }
  }

  return {
    run,
    /** True while this exact action is in flight. */
    isPending: (orderId: string, status: OrderStatus) => pending === orderId + ':' + status,
    /** True while any action on this order is in flight. */
    isBusy: (orderId: string) => !!pending?.startsWith(orderId + ':'),
    errorFor: (orderId: string) => errors[orderId],
    clearError: (orderId: string) => setErrors(({ [orderId]: _cleared, ...rest }) => rest),
  };
}
