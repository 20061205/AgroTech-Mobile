import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { graphql } from 'graphql';
import { ObjectId, type Db, type Document } from 'mongodb';
import { APPROXIMATE_RADIUS_METERS, approximate, createAppSchema, geoPoint } from '../src/schema.js';

const secret = 'a'.repeat(32);
const farmerId = new ObjectId();
const buyerId = new ObjectId();
const strangerId = new ObjectId();
const listingId = new ObjectId();
const farm = { lat: 7.95637, lng: 80.75941 };
const listing = { _id: listingId, farmerId, title: 'Red onions', description: 'Fresh', cropType: 'Onion', pricePerKg: 120, availableQuantityKg: 40, totalQuantityKg: 50, unit: 'kg', images: [], location: { type: 'Point', coordinates: [farm.lng, farm.lat] }, createdAt: new Date() };

/** Great-circle distance in metres. */
function distance(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

function fakeDb(options: { products?: Document[]; orders?: Document[]; inserted?: Document[] } = {}) {
  const cursor = (rows: Document[]) => ({ sort: () => cursor(rows), skip: () => cursor(rows), limit: () => cursor(rows), toArray: async () => rows });
  const collections: Record<string, unknown> = {
    products: {
      find: () => cursor(options.products ?? [listing]),
      findOne: async () => null,
      insertOne: async (row: Document) => { options.inserted?.push(row); return { insertedId: new ObjectId() }; },
    },
    orders: { find: () => cursor(options.orders ?? []) },
  };
  return { collection: (name: string) => collections[name] } as unknown as Db;
}

// GraphQL results use null-prototype objects; round-trip through JSON so strict deepEqual compares values only.
const run = async (db: Db, source: string, userId: ObjectId | null) =>
  JSON.parse(JSON.stringify(await graphql({ schema: createAppSchema(db, secret), source, contextValue: { userId: userId ? String(userId) : null } }))) as {
    data?: unknown;
    errors?: { message: string }[];
  };

test('approximate area always contains the real farm location', () => {
  for (let i = 0; i < 2000; i++) {
    const point = { lat: 5.9 + Math.random() * 4, lng: 79.6 + Math.random() * 2.3 };
    const area = approximate(point);
    assert.ok(distance(point, area) <= area.radiusMeters, `point ${JSON.stringify(point)} outside its area`);
  }
  assert.equal(approximate(farm).radiusMeters, APPROXIMATE_RADIUS_METERS);
});

test('geoPoint reads GeoJSON and ignores the empty legacy objects', () => {
  assert.deepEqual(geoPoint(listing.location), farm);
  assert.equal(geoPoint({}), null);
  assert.equal(geoPoint({ type: 'Point', coordinates: [500, 7] }), null);
  assert.equal(geoPoint(undefined), null);
});

test('buyers see only the approximate area; the owner sees the exact pin', async () => {
  const query = '{ listings { location { lat lng } approximateLocation { lat lng radiusMeters } } }';
  const asBuyer = await run(fakeDb(), query, buyerId);
  assert.equal(asBuyer.errors, undefined);
  const seen = (asBuyer.data as { listings: { location: unknown; approximateLocation: { lat: number; lng: number } }[] }).listings[0];
  assert.equal(seen.location, null);
  assert.notDeepEqual({ lat: seen.approximateLocation.lat, lng: seen.approximateLocation.lng }, farm);

  const asOwner = await run(fakeDb(), query, farmerId);
  assert.deepEqual((asOwner.data as { listings: { location: unknown }[] }).listings[0].location, farm);
});

test('createListing stores the pin as GeoJSON and rejects invalid coordinates', async () => {
  const inserted: Document[] = [];
  const create = (lat: number, lng: number) =>
    run(fakeDb({ inserted }), `mutation { createListing(input: { title: "Onions", description: "Fresh", cropType: "Onion", pricePerKg: 100, quantityKg: 10, unit: "kg", location: { lat: ${lat}, lng: ${lng} }, clientMutationId: "c-${lat}" }) { id location { lat lng } } }`, farmerId);
  const ok = await create(farm.lat, farm.lng);
  assert.equal(ok.errors, undefined);
  assert.deepEqual(inserted[0].location, { type: 'Point', coordinates: [farm.lng, farm.lat] });
  const bad = await create(95, 80);
  assert.equal(bad.errors?.[0]?.message, 'Listing location is invalid');
});

test('pickupLocation is revealed only after acceptance and only to the order parties', async () => {
  const order = (status: string) => ({ _id: new ObjectId(), buyerId, farmerId, listingId, quantityKg: 1, unitPriceMinor: 12000, totalMinor: 12000, currency: 'LKR', status, createdAt: new Date(), listingSnapshot: { ...listing, id: String(listingId), farmerId: String(farmerId) } });
  const query = '{ myOrders { status pickupLocation { lat lng } } }';
  const pickup = async (status: string, userId: ObjectId) =>
    ((await run(fakeDb({ orders: [order(status)] }), query, userId)).data as { myOrders: { pickupLocation: unknown }[] }).myOrders[0].pickupLocation;

  assert.equal(await pickup('PLACED', buyerId), null);
  assert.deepEqual(await pickup('ACCEPTED', buyerId), farm);
  assert.deepEqual(await pickup('FULFILLED', buyerId), farm);
  assert.equal(await pickup('ACCEPTED', strangerId), null);
});
