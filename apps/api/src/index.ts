import 'dotenv/config';
import { createServer } from 'node:http';
import { MongoClient } from 'mongodb';
import { createYoga } from 'graphql-yoga';
import jwt from 'jsonwebtoken';
import { CropService } from './crop-service.js';
import { createAppSchema } from './schema.js';

const mongoUri = process.env.MONGODB_URI;
const jwtSecret = process.env.JWT_SECRET;
if (!mongoUri || !jwtSecret || jwtSecret.length < 32 || jwtSecret === 'your-secret-key') throw new Error('Set MONGODB_URI and a JWT_SECRET of at least 32 characters');
const port = Number(process.env.PORT || 4001);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
const fastApiUrl = process.env.FASTAPI_URL || 'http://127.0.0.1:8000';
const mongo = new MongoClient(mongoUri);
await mongo.connect();
const schema = createAppSchema(mongo.db(), new CropService(fastApiUrl), jwtSecret);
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
  process.on(signal, () => server.close(() => { void mongo.close(); }));
}
