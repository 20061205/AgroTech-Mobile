import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { graphql } from 'graphql';
import type { Db } from 'mongodb';
import { createAppSchema } from '../src/schema.js';
import { CropService } from '../src/crop-service.js';

test('GraphQL exposes the recommendation response with the mobile-facing field names', async () => {
  const service = new CropService('http://localhost:8000', async () => Response.json({ success: true, recommendations: [{ crop: 'maize', confidence: 0.5, confidence_percentage: '50%' }] }));
  const schema = createAppSchema({} as Db, service, 'a'.repeat(32));
  const result = await graphql({ schema, source: '{ cropRecommendations(location: "Matale") { crop confidence confidencePercentage } }', contextValue: { userId: null } });
  assert.equal(result.errors, undefined);
  assert.deepEqual(JSON.parse(JSON.stringify(result.data)), { cropRecommendations: [{ crop: 'maize', confidence: 0.5, confidencePercentage: '50%' }] });
});

test('GraphQL exposes validation errors and never invokes the upstream on invalid input', async () => {
  const service = new CropService('http://localhost:8000', async () => { throw new Error('unexpected request'); });
  const schema = createAppSchema({} as Db, service, 'a'.repeat(32));
  const result = await graphql({ schema, source: '{ cropRecommendations(location: "  ") { crop } }', contextValue: { userId: null } });
  assert.equal(result.errors?.[0].extensions.code, 'BAD_USER_INPUT');
});
