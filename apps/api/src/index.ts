import 'dotenv/config';
import { setServers } from 'node:dns';
import { createServer } from 'node:http';
import { MongoClient } from 'mongodb';
import { createYoga } from 'graphql-yoga';
import jwt from 'jsonwebtoken';
import { createAppSchema } from './schema.js';
import { defaultAssistantProviders } from './assistant-providers.js';
import { ensureDiseaseGuides } from './disease-seed.js';

// Atlas uses DNS SRV records. Use public resolvers when the local resolver
// rejects Node's SRV lookups.
setServers(['8.8.8.8', '8.8.4.4']);

const mongoUri = process.env.MONGODB_URI;
const cropMongoUri = process.env.CROP_MONGODB_URI || mongoUri;
const jwtSecret = process.env.JWT_SECRET;
if (!mongoUri || !jwtSecret || jwtSecret.length < 32 || jwtSecret === 'your-secret-key') throw new Error('Set MONGODB_URI and a JWT_SECRET of at least 32 characters');
const port = Number(process.env.PORT || 4001);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
const mongo = new MongoClient(mongoUri);
await mongo.connect();
const cropMongo = cropMongoUri === mongoUri ? mongo : new MongoClient(cropMongoUri!);
if (cropMongo !== mongo) await cropMongo.connect();
// Farmers' incoming-orders list (idempotent: no-op when the index already exists).
await mongo.db().collection('orders').createIndex({ farmerId: 1, status: 1, createdAt: -1 }).catch(error => {
  console.warn('Could not create the orders index:', error instanceof Error ? error.message : error);
});
await ensureDiseaseGuides(mongo.db(), cropMongo.db()).catch(error => {
  console.warn('Could not initialize disease guides:', error instanceof Error ? error.message : error);
});
const schema = createAppSchema(mongo.db(), jwtSecret, cropMongo.db(), defaultAssistantProviders());
const yoga = createYoga({
  schema,
  context: ({ request }) => {
    const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
    try {
      const payload = token ? jwt.verify(token, jwtSecret, { algorithms: ['HS256'] }) : null;
      return { userId: payload && typeof payload !== 'string' && typeof payload.userId === 'string' ? payload.userId : null };
    } catch {
      return { userId: null };
    }
  },
});
const server = createServer(yoga);
server.listen(port, () => console.log(`GraphQL API listening on port ${port}`));
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => server.close(() => { void mongo.close(); if (cropMongo !== mongo) void cropMongo.close(); }));
}
