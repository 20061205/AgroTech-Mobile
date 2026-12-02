import type { CreateIndexesOptions, Db, IndexSpecification } from 'mongodb';

export type IndexDefinition = {
  collection: string;
  key: IndexSpecification;
  options?: CreateIndexesOptions;
  target?: 'main' | 'crop';
};

const stringClientMutationPartial = { clientMutationId: { $type: 'string' } } as const;

/**
 * Idempotent index definitions matching queries, sorting, and idempotency keys in `schema.ts`,
 * `order-transitions.ts`, `assistant.ts`, and `disease-seed.ts`.
 */
export const DATABASE_INDEXES: IndexDefinition[] = [
  // Users: keep existing unique email/username/phone indexes aligned with registration/login.
  { collection: 'users', key: { email: 1 }, options: { unique: true } },

  // Marketplace listings (`products`)
  { collection: 'products', key: { availableQuantityKg: 1, createdAt: -1 } },
  { collection: 'products', key: { cropType: 1, availableQuantityKg: 1, createdAt: -1 } },
  { collection: 'products', key: { farmerId: 1, createdAt: -1 } },
  {
    collection: 'products',
    key: { farmerId: 1, clientMutationId: 1 },
    options: { unique: true, partialFilterExpression: stringClientMutationPartial },
  },

  // Orders
  { collection: 'orders', key: { buyerId: 1, createdAt: -1 } },
  { collection: 'orders', key: { farmerId: 1, status: 1, createdAt: -1 } },
  {
    collection: 'orders',
    key: { buyerId: 1, clientMutationId: 1 },
    options: { unique: true, partialFilterExpression: stringClientMutationPartial },
  },

  // Community forum (`categories`, `threads`, `posts`)
  { collection: 'categories', key: { name: 1 }, options: { unique: true } },
  { collection: 'threads', key: { last_updated: -1 } },
  {
    collection: 'threads',
    key: { user_id: 1, clientMutationId: 1 },
    options: { unique: true, partialFilterExpression: stringClientMutationPartial },
  },
  { collection: 'posts', key: { thread_id: 1, created_at: 1 } },
  {
    collection: 'posts',
    key: { user_id: 1, clientMutationId: 1 },
    options: { unique: true, partialFilterExpression: stringClientMutationPartial },
  },

  // Assistant message history & per-user 60s rate check
  { collection: 'assistantMessages', key: { userId: 1, createdAt: -1 } },

  // Curated agronomic guides & market prices
  { collection: 'cropGuides', key: { cropId: 1, stage: 1, region: 1 } },
  { collection: 'fertilizerGuides', key: { cropId: 1, stage: 1, region: 1 } },
  { collection: 'diseaseGuides', key: { cropId: 1, diseaseKey: 1 }, options: { unique: true } },
  { collection: 'diseaseGuides', key: { title: 1 } },
  { collection: 'marketPrices', key: { cropId: 1, observationDate: -1 } },
  { collection: 'marketPrices', key: { marketId: 1, observationDate: -1 } },
  { collection: 'marketPrices', key: { observationDate: -1 } },

  // Crop database
  { collection: 'crops', key: { name: 1, cropKey: 1 }, target: 'crop' },
  {
    collection: 'crops',
    key: { cropKey: 1 },
    options: { partialFilterExpression: { cropKey: { $type: 'string' } } },
    target: 'crop',
  },
];

export async function ensureDatabaseIndexes(database: Db, cropDatabase: Db = database): Promise<string[]> {
  const ensured: string[] = [];
  for (const def of DATABASE_INDEXES) {
    const targetDb = def.target === 'crop' ? cropDatabase : database;
    const indexName = await targetDb.collection(def.collection).createIndex(def.key, def.options ?? {});
    ensured.push(`${def.collection}.${indexName}`);
  }
  return ensured;
}
