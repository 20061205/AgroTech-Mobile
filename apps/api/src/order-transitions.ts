import { GraphQLError } from 'graphql';
import { ObjectId, type ClientSession, type Db, type Document } from 'mongodb';

export type OrderStatus = 'PLACED' | 'ACCEPTED' | 'REJECTED' | 'FULFILLED' | 'CANCELLED' | 'EXPIRED';
type Party = 'farmer' | 'buyer';

/**
 * Order state machine (AGENTS.md §8). The server authorises every transition:
 * - the listing's farmer accepts or declines a new order, then marks accepted orders fulfilled;
 * - the buyer may cancel only while the order is still waiting for the farmer.
 */
const TRANSITIONS: Record<Party, Partial<Record<OrderStatus, OrderStatus[]>>> = {
  farmer: { PLACED: ['ACCEPTED', 'REJECTED'], ACCEPTED: ['FULFILLED'] },
  buyer: { PLACED: ['CANCELLED'] },
};

/** Transitions that give the reserved quantity back to the listing. */
const RESTORES_STOCK: OrderStatus[] = ['REJECTED', 'CANCELLED'];

const MAX_REASON_LENGTH = 200;

const describe: Record<OrderStatus, string> = {
  PLACED: 'waiting for the farmer',
  ACCEPTED: 'accepted',
  REJECTED: 'declined',
  FULFILLED: 'fulfilled',
  CANCELLED: 'cancelled',
  EXPIRED: 'expired',
};
const action: Record<OrderStatus, string> = {
  PLACED: 'reopened',
  ACCEPTED: 'accepted',
  REJECTED: 'declined',
  FULFILLED: 'marked as fulfilled',
  CANCELLED: 'cancelled',
  EXPIRED: 'expired',
};

const fail = (message: string, code: string) => new GraphQLError(message, { extensions: { code } });

export function canTransition(party: Party, from: OrderStatus, to: OrderStatus) {
  return TRANSITIONS[party][from]?.includes(to) ?? false;
}

export type TransitionInput = { id: string; status: OrderStatus; reason?: string | null; clientMutationId: string };

/**
 * Moves an order to a new status for its farmer or buyer.
 *
 * The update is conditional on the status we read, so two people acting at once cannot both succeed (the loser
 * gets CONFLICT). Declines and cancellations restore stock in the same MongoDB transaction as the status change,
 * which makes the restore happen exactly once. Repeating a request with the same clientMutationId after it
 * succeeded returns the order unchanged, so retries after a dropped connection are safe.
 */
export async function transitionOrder(database: Db, actor: ObjectId, input: TransitionInput): Promise<Document> {
  if (!input.clientMutationId) throw fail('Request ID is required', 'BAD_USER_INPUT');
  if (!ObjectId.isValid(input.id)) throw fail('Invalid order', 'BAD_USER_INPUT');

  const orders = database.collection('orders');
  const order = await orders.findOne({ _id: new ObjectId(input.id) });
  if (!order) throw fail('Order not found', 'NOT_FOUND');

  const party: Party | null = order.farmerId?.equals?.(actor) ? 'farmer' : order.buyerId?.equals?.(actor) ? 'buyer' : null;
  if (!party) throw fail('This is not your order', 'FORBIDDEN');

  if (order.status === input.status && order.lastTransitionId === input.clientMutationId) return order;

  const from = order.status as OrderStatus;
  const to = input.status;
  const roleCanEverDoThis = Object.values(TRANSITIONS[party]).some(targets => targets?.includes(to));
  if (!roleCanEverDoThis) {
    throw fail(party === 'buyer' ? 'Only the farmer can change this order to ' + describe[to] + '.' : 'Only the buyer can cancel this order.', 'FORBIDDEN');
  }
  if (!canTransition(party, from, to)) {
    throw fail(`This order is already ${describe[from]} and cannot be ${action[to]}.`, 'INVALID_TRANSITION');
  }

  const now = new Date();
  const reason = to === 'REJECTED' ? input.reason?.trim().slice(0, MAX_REASON_LENGTH) || null : undefined;
  const set: Document = { status: to, updatedAt: now, lastTransitionId: input.clientMutationId };
  if (reason !== undefined) set.decisionReason = reason;

  const apply = async (session?: ClientSession) => {
    const updated = await orders.findOneAndUpdate({ _id: order._id, status: from }, { $set: set }, { returnDocument: 'after', session });
    if (!updated) throw fail('This order was updated by someone else. Refresh and try again.', 'CONFLICT');
    if (RESTORES_STOCK.includes(to)) {
      await database
        .collection('products')
        .updateOne({ _id: order.listingId }, { $inc: { availableQuantityKg: Number(order.quantityKg) }, $set: { updatedAt: now } }, { session });
    }
    return updated;
  };

  if (!RESTORES_STOCK.includes(to)) return apply();
  // Transactions need a replica set (MongoDB Atlas is one; see the API README for local development).
  return database.client.withSession(session => session.withTransaction(() => apply(session)));
}
