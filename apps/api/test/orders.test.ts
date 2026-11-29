import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { graphql } from 'graphql';
import { ObjectId, type Db, type Document } from 'mongodb';
import { createAppSchema } from '../src/schema.js';

const secret = 'a'.repeat(32);
const buyerId = new ObjectId();
const farmerId = new ObjectId();
const listingId = new ObjectId();
const createdAt = new Date('2026-11-20T08:30:00.000Z');

const listing = { _id: listingId, farmerId, title: 'Red onions', description: 'Fresh', cropType: 'Onion', pricePerKg: 120, availableQuantityKg: 40, totalQuantityKg: 50, unit: 'kg', images: [] };

/** Minimal in-memory stand-in for the collections the order resolvers use. */
function fakeDb(options: { products?: Document | null; orders?: Document[] } = {}) {
  const cursor = (rows: Document[]) => ({ sort: () => cursor(rows), skip: () => cursor(rows), limit: () => cursor(rows), toArray: async () => rows });
  const collections: Record<string, unknown> = {
    orders: {
      find: () => cursor(options.orders ?? []),
      findOne: async () => null,
      insertOne: async () => ({ insertedId: new ObjectId() }),
    },
    products: {
      findOneAndUpdate: async () => options.products ?? null,
      findOne: async () => listing,
    },
  };
  return { collection: (name: string) => collections[name] } as unknown as Db;
}

const run = (db: Db, source: string, userId: ObjectId = buyerId) =>
  graphql({ schema: createAppSchema(db, secret), source, contextValue: { userId: String(userId) } });

test('myOrders returns an id and an ISO createdAt for stored orders', async () => {
  const orderId = new ObjectId();
  const db = fakeDb({ orders: [{ _id: orderId, buyerId, farmerId, listingId, quantityKg: 2, unitPriceMinor: 12000, totalMinor: 24000, currency: 'LKR', status: 'PLACED', createdAt, listingSnapshot: { ...listing, id: String(listingId) } }] });
  const result = await run(db, '{ myOrders { id createdAt status totalMinor listing { id title } } }');
  assert.equal(result.errors, undefined);
  const [order] = (result.data as { myOrders: { id: string; createdAt: string; listing: { title: string } }[] }).myOrders;
  assert.equal(order.id, String(orderId));
  assert.equal(order.createdAt, createdAt.toISOString());
  assert.equal(order.listing.title, 'Red onions');
});

test('placeOrder succeeds without a non-null id error', async () => {
  const db = fakeDb({ products: { ...listing, availableQuantityKg: 38 } });
  const result = await run(db, 'mutation { placeOrder(input: { listingId: "' + String(listingId) + '", quantityKg: 2, clientMutationId: "req-1" }) { id totalMinor status createdAt } }');
  assert.equal(result.errors, undefined);
  const order = (result.data as { placeOrder: { id: string; totalMinor: number; status: string; createdAt: string } }).placeOrder;
  assert.ok(ObjectId.isValid(order.id));
  assert.equal(order.totalMinor, 24000);
  assert.equal(order.status, 'PLACED');
  assert.ok(!Number.isNaN(Date.parse(order.createdAt)));
});

test('placeOrder explains when a farmer orders their own listing', async () => {
  const result = await run(fakeDb({ products: null }), 'mutation { placeOrder(input: { listingId: "' + String(listingId) + '", quantityKg: 1, clientMutationId: "req-2" }) { id } }', farmerId);
  assert.equal(result.errors?.[0]?.message, 'You cannot order your own listing');
  assert.equal(result.errors?.[0]?.extensions.code, 'FORBIDDEN');
});
