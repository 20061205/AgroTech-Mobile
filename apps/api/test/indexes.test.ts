import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import type { CreateIndexesOptions, Db, IndexSpecification } from 'mongodb';
import { DATABASE_INDEXES, ensureDatabaseIndexes } from '../src/indexes.js';

type Recorded = {
  db: 'main' | 'crop';
  collection: string;
  key: IndexSpecification;
  options: CreateIndexesOptions;
};

function mockDb(label: 'main' | 'crop', recorded: Recorded[]): Db {
  return {
    collection: (name: string) => ({
      createIndex: async (key: IndexSpecification, options: CreateIndexesOptions = {}) => {
        recorded.push({ db: label, collection: name, key, options });
        return Object.keys(key).join('_');
      },
    }),
  } as unknown as Db;
}

test('ensureDatabaseIndexes routes main and crop indexes and sets partial unique idempotency constraints', async () => {
  const recorded: Recorded[] = [];
  const mainDb = mockDb('main', recorded);
  const cropDb = mockDb('crop', recorded);

  const ensured = await ensureDatabaseIndexes(mainDb, cropDb);
  assert.equal(ensured.length, DATABASE_INDEXES.length);

  const cropTargets = recorded.filter(item => item.db === 'crop');
  assert.deepEqual(
    cropTargets.map(item => item.collection),
    ['crops', 'crops'],
  );

  for (const collection of ['products', 'orders', 'threads', 'posts']) {
    const idempotency = recorded.find(
      item =>
        item.db === 'main' &&
        item.collection === collection &&
        'clientMutationId' in (item.key as Record<string, unknown>),
    );
    assert.ok(idempotency, `Expected idempotency index on ${collection}`);
    assert.equal(idempotency.options.unique, true);
    assert.deepEqual(idempotency.options.partialFilterExpression, { clientMutationId: { $type: 'string' } });
  }
});
