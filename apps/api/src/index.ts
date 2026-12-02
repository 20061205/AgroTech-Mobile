import 'dotenv/config';
import { createServer } from 'node:http';
import { MongoClient } from 'mongodb';
import { configureDnsServers } from './security.js';
import { createYogaApp } from './server.js';

const isProduction = process.env.NODE_ENV === 'production';
configureDnsServers({ isProduction, dnsServers: process.env.DNS_SERVERS });

const mongoUri = process.env.MONGODB_URI;
const cropMongoUri = process.env.CROP_MONGODB_URI || mongoUri;
const jwtSecret = process.env.JWT_SECRET;
if (!mongoUri || !jwtSecret || jwtSecret.length < 32 || jwtSecret === 'your-secret-key' || jwtSecret === 'replace-with-a-long-random-secret') {
  throw new Error('Set MONGODB_URI and a JWT_SECRET of at least 32 characters');
}
const port = Number(process.env.PORT || 4001);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');

const rateLimitMax = process.env.RATE_LIMIT_MAX_REQUESTS ? Number(process.env.RATE_LIMIT_MAX_REQUESTS) : undefined;
if (rateLimitMax !== undefined && (!Number.isInteger(rateLimitMax) || rateLimitMax < 1)) {
  throw new Error('Invalid RATE_LIMIT_MAX_REQUESTS');
}

const mongo = new MongoClient(mongoUri);
await mongo.connect();
const cropMongo = cropMongoUri === mongoUri ? mongo : new MongoClient(cropMongoUri!);
if (cropMongo !== mongo) await cropMongo.connect();

const yoga = createYogaApp({
  database: mongo.db(),
  cropDatabase: cropMongo.db(),
  jwtSecret,
  isProduction,
  rateLimits: rateLimitMax ? { generalMax: rateLimitMax } : undefined,
  checkReadiness: async () => {
    await mongo.db().command({ ping: 1 });
    if (cropMongo !== mongo) await cropMongo.db().command({ ping: 1 });
    return true;
  },
});

const server = createServer(yoga);
server.listen(port, () => console.log(`GraphQL API listening on port ${port}`));

let shuttingDown = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    if (shuttingDown) return;
    shuttingDown = true;
    const forceExit = setTimeout(() => process.exit(1), 10_000);
    forceExit.unref();
    server.close(async () => {
      try {
        await mongo.close();
        if (cropMongo !== mongo) await cropMongo.close();
        process.exit(0);
      } catch {
        process.exit(1);
      }
    });
  });
}
