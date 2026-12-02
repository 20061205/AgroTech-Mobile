import 'dotenv/config';
import { MongoClient } from 'mongodb';
import { ensureDatabaseIndexes } from './indexes.js';
import { configureDnsServers } from './security.js';

const isProduction = process.env.NODE_ENV === 'production';
configureDnsServers({ isProduction, dnsServers: process.env.DNS_SERVERS });

const mongoUri = process.env.MONGODB_URI;
const cropMongoUri = process.env.CROP_MONGODB_URI || mongoUri;
if (!mongoUri) {
  throw new Error('Set MONGODB_URI before ensuring indexes');
}

const mongo = new MongoClient(mongoUri);
await mongo.connect();
const cropMongo = cropMongoUri === mongoUri ? mongo : new MongoClient(cropMongoUri!);
if (cropMongo !== mongo) await cropMongo.connect();

try {
  const ensured = await ensureDatabaseIndexes(mongo.db(), cropMongo.db());
  console.log(`Ensured ${ensured.length} MongoDB indexes:`);
  for (const name of ensured) console.log(`  - ${name}`);
} finally {
  await mongo.close();
  if (cropMongo !== mongo) await cropMongo.close();
}
