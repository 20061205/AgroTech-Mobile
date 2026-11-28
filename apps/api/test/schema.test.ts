import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import type { Db } from 'mongodb';
import { createAppSchema } from '../src/schema.js';

test('schema exposes native registration and excludes the legacy FastAPI recommendation contract', () => {
  const schema = createAppSchema({} as Db, 'a'.repeat(32));
  assert.ok(schema.getMutationType()?.getFields().register);
  assert.ok(schema.getMutationType()?.getFields().login);
  assert.ok(schema.getMutationType()?.getFields().createListing);
  assert.ok(schema.getMutationType()?.getFields().placeOrder);
  assert.ok(schema.getMutationType()?.getFields().createQuestion);
  assert.ok(schema.getQueryType()?.getFields().marketPrices);
  assert.ok(schema.getQueryType()?.getFields().cropGuide);
  assert.equal(schema.getQueryType()?.getFields().cropRecommendations, undefined);
});
