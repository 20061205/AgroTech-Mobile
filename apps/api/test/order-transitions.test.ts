import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { graphql } from 'graphql';
import { ObjectId, type Db, type Document } from 'mongodb';
import { createAppSchema } from '../src/schema.js';

const secret = 'a'.repeat(32);
const farmerId = new ObjectId();
const buyerId = new ObjectId();
const strangerId = new ObjectId();
const listingId = new ObjectId();

const same = (a: unknown, b: unknown) => String(a) === String(b);

/** In-memory collections with just enough MongoDB behaviour for the order resolvers. */
function fakeDb(initialStatus: string, options: { raceTo?: string } = {}) {
  const order: Document = {
    _id: new ObjectId(), buyerId, farmerId, listingId, quantityKg: 3, unitPriceMinor: 12000, totalMinor: 36000, currency: 'LKR',
    status: initialStatus, createdAt: new Date('2026-11-01T00:00:00Z'), updatedAt: new Date('2026-11-01T00:00:00Z'),
    listingSnapshot: { _id: listingId, id: String(listingId), farmerId: String(farmerId), title: 'Red onions', cropType: 'Onion', unit: 'kg', images: [] },
  };
  const product = { _id: listingId, availableQuantityKg: 10 };
  const users: Document[] = [
    { _id: buyerId, username: 'kamal', name: 'Kamal Perera', email: 'kamal@example.com' },
    { _id: farmerId, username: 'nimal', name: 'Nimal', email: 'nimal@example.com' },
  ];
  const stats = { stockRestores: 0, transactions: 0 };
  const matches = (row: Document, filter: Document) =>
    Object.entries(filter).every(([key, value]) =>
      value && typeof value === 'object' && '$in' in value ? (value.$in as unknown[]).includes(row[key]) : same(row[key], value),
    );
  const cursor = (rows: Document[]) => ({ sort: () => cursor(rows), skip: () => cursor(rows), limit: () => cursor(rows), toArray: async () => rows });

  const collections: Record<string, unknown> = {
    orders: {
      findOne: async (filter: Document) => (matches(order, filter) ? { ...order } : null),
      find: (filter: Document) => cursor(matches(order, filter) ? [{ ...order }] : []),
      findOneAndUpdate: async (filter: Document, update: { $set: Document }) => {
        if (options.raceTo) order.status = options.raceTo; // someone else changed it first
        if (!matches(order, filter)) return null;
        Object.assign(order, update.$set);
        return { ...order };
      },
    },
    products: {
      updateOne: async (_filter: Document, update: { $inc: { availableQuantityKg: number } }) => {
        product.availableQuantityKg += update.$inc.availableQuantityKg;
        stats.stockRestores += 1;
        return { modifiedCount: 1 };
      },
    },
    users: { findOne: async (filter: Document) => users.find(u => same(u._id, filter._id)) ?? null },
  };
  const client = {
    withSession: async (fn: (session: unknown) => Promise<unknown>) =>
      fn({ withTransaction: async (cb: () => Promise<unknown>) => { stats.transactions += 1; return cb(); } }),
  };
  const db = { collection: (name: string) => collections[name], client } as unknown as Db;
  return { db, order, product, stats };
}

const run = async (db: Db, source: string, userId: ObjectId) =>
  JSON.parse(JSON.stringify(await graphql({ schema: createAppSchema(db, secret), source, contextValue: { userId: String(userId) } }))) as {
    data?: Record<string, Document>;
    errors?: { message: string; extensions: { code: string } }[];
  };

const transition = (orderId: unknown, status: string, extra = '') =>
  `mutation { transitionOrder(input: { id: "${String(orderId)}", status: ${status}, clientMutationId: "t-${status}"${extra} }) { id status decisionReason buyerName buyerEmail } }`;

test('farmer accepts, then fulfils; stock is untouched', async () => {
  const f = fakeDb('PLACED');
  const accepted = await run(f.db, transition(f.order._id, 'ACCEPTED'), farmerId);
  assert.equal(accepted.errors, undefined);
  assert.equal(accepted.data?.transitionOrder.status, 'ACCEPTED');
  const fulfilled = await run(f.db, transition(f.order._id, 'FULFILLED'), farmerId);
  assert.equal(fulfilled.data?.transitionOrder.status, 'FULFILLED');
  assert.equal(f.stats.stockRestores, 0);
  assert.equal(f.product.availableQuantityKg, 10);
});

test('farmer declines with a reason; stock is restored once inside a transaction', async () => {
  const f = fakeDb('PLACED');
  const longReason = 'Sold elsewhere. '.repeat(30);
  const result = await run(f.db, transition(f.order._id, 'REJECTED', `, reason: "${longReason}"`), farmerId);
  assert.equal(result.errors, undefined);
  assert.equal(result.data?.transitionOrder.status, 'REJECTED');
  assert.equal(result.data?.transitionOrder.decisionReason.length, 200);
  assert.equal(f.product.availableQuantityKg, 13);
  assert.equal(f.stats.transactions, 1);

  // Retrying the same request (same clientMutationId) succeeds without restoring stock again.
  const retry = await run(f.db, transition(f.order._id, 'REJECTED', `, reason: "${longReason}"`), farmerId);
  assert.equal(retry.errors, undefined);
  assert.equal(f.product.availableQuantityKg, 13);
  assert.equal(f.stats.stockRestores, 1);
});

test('buyer cancels a placed order and gets the stock back on the listing', async () => {
  const f = fakeDb('PLACED');
  const result = await run(f.db, transition(f.order._id, 'CANCELLED'), buyerId);
  assert.equal(result.errors, undefined);
  assert.equal(result.data?.transitionOrder.status, 'CANCELLED');
  assert.equal(f.product.availableQuantityKg, 13);
});

test('invalid transitions are rejected with clear codes', async () => {
  const cases: [string, string, ObjectId, string][] = [
    ['ACCEPTED', 'CANCELLED', buyerId, 'INVALID_TRANSITION'], // buyer cannot cancel after acceptance
    ['FULFILLED', 'REJECTED', farmerId, 'INVALID_TRANSITION'],
    ['PLACED', 'FULFILLED', farmerId, 'INVALID_TRANSITION'],
    ['REJECTED', 'ACCEPTED', farmerId, 'INVALID_TRANSITION'],
    ['PLACED', 'ACCEPTED', buyerId, 'FORBIDDEN'], // buyer cannot accept their own order
    ['PLACED', 'CANCELLED', farmerId, 'FORBIDDEN'], // farmer declines instead of cancelling
    ['PLACED', 'ACCEPTED', strangerId, 'FORBIDDEN'],
  ];
  for (const [from, to, who, code] of cases) {
    const f = fakeDb(from);
    const result = await run(f.db, transition(f.order._id, to), who);
    assert.equal(result.errors?.[0]?.extensions.code, code, `${from} -> ${to}`);
    assert.equal(f.order.status, from);
    assert.equal(f.product.availableQuantityKg, 10);
  }
});

test('a concurrent change makes the slower request fail with CONFLICT and leaves stock alone', async () => {
  const f = fakeDb('PLACED', { raceTo: 'CANCELLED' });
  const result = await run(f.db, transition(f.order._id, 'REJECTED'), farmerId);
  assert.equal(result.errors?.[0]?.extensions.code, 'CONFLICT');
  assert.equal(f.stats.stockRestores, 0);
});

test('incomingOrders is scoped to the farmer and filters by status', async () => {
  const f = fakeDb('PLACED');
  const query = (status: string) => `{ incomingOrders${status} { id status buyerName } }`;
  const mine = await run(f.db, query(''), farmerId);
  assert.equal(mine.data?.incomingOrders.length, 1);
  assert.equal(mine.data?.incomingOrders[0].buyerName, 'Kamal Perera');
  assert.equal((await run(f.db, query('(status: [ACCEPTED])'), farmerId)).data?.incomingOrders.length, 0);
  assert.equal((await run(f.db, query(''), buyerId)).data?.incomingOrders.length, 0);
});

test('buyer email is shared with the farmer only after acceptance', async () => {
  const email = async (status: string, who: ObjectId) =>
    (await run(fakeDb(status).db, '{ myOrders { buyerEmail } incomingOrders { buyerEmail } }', who)).data;
  assert.equal((await email('PLACED', farmerId))?.incomingOrders[0].buyerEmail, null);
  assert.equal((await email('ACCEPTED', farmerId))?.incomingOrders[0].buyerEmail, 'kamal@example.com');
  assert.equal((await email('ACCEPTED', buyerId))?.myOrders[0].buyerEmail, null);
});
