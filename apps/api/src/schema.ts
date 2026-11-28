import { createSchema } from 'graphql-yoga';
import { GraphQLError } from 'graphql';
import { ObjectId, type Db, type Document } from 'mongodb';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { CropService, type ManualConditions } from './crop-service.js';

type Context = { userId: string | null };

export function createAppSchema(database: Db, cropService: CropService, jwtSecret: string) {
  return createSchema<Context>({
    typeDefs: `
      type User { id: ID!, username: String!, name: String, email: String! }
      type AuthPayload { token: String!, user: User! }
      input LoginInput { email: String!, password: String! }
      type Product { id: ID!, title: String!, cropType: String!, pricePerKg: Float!, availableQuantityKg: Float!, address: String }
      type Category { name: String! }
      type Thread { id: ID!, title: String!, post_count: Int, category: Category! }
      type CropRecommendation { crop: String!, confidence: Float!, confidencePercentage: String, suitability: String, method: String, note: String }
      input ManualCropInput { nitrogen: Float!, temperature: Float!, humidity: Float!, ph: Float!, rainfall: Float! }
      type Query {
        me: User
        products(limit: Int = 20, offset: Int = 0): [Product!]!
        threads(limit: Int = 10, offset: Int = 0): [Thread!]!
        cropRecommendations(location: String!): [CropRecommendation!]!
        manualCropRecommendations(input: ManualCropInput!): [CropRecommendation!]!
      }
      type Mutation { login(input: LoginInput!): AuthPayload! }
    `,
    resolvers: {
      Query: {
        me: async (_root: unknown, _args: unknown, context: Context) => {
          if (!context.userId || !ObjectId.isValid(context.userId)) return null;
          const user = await database.collection('users').findOne({ _id: new ObjectId(context.userId) });
          return user ? { ...user, id: String(user._id) } : null;
        },
        products: async (_root: unknown, args: { limit: number; offset: number }) => {
          const limit = Math.max(1, Math.min(args.limit, 100));
          const offset = Math.max(0, Math.min(args.offset, 10000));
          const products = await database.collection('products').find().sort({ createdAt: -1 }).skip(offset).limit(limit).toArray();
          return products.map(product => ({ ...product, id: String(product._id) }));
        },
        threads: async (_root: unknown, args: { limit: number; offset: number }) => {
          const limit = Math.max(1, Math.min(args.limit, 100));
          const offset = Math.max(0, Math.min(args.offset, 10000));
          const threads = await database.collection('threads').aggregate([
            { $sort: { last_updated: -1 } }, { $skip: offset }, { $limit: limit },
            { $lookup: { from: 'categories', localField: 'category_id', foreignField: '_id', as: 'categories' } },
            { $lookup: { from: 'posts', localField: '_id', foreignField: 'thread_id', as: 'posts' } },
          ]).toArray();
          return threads.filter(thread => thread.categories.length).map(thread => ({ ...thread, id: String(thread._id), category: thread.categories[0], post_count: thread.posts.length }));
        },
        cropRecommendations: async (_root: unknown, args: { location: string }) => cropService.byLocation(args.location),
        manualCropRecommendations: async (_root: unknown, args: { input: ManualConditions }) => cropService.manual(args.input),
      },
      Mutation: {
        login: async (_root: unknown, args: { input: { email: string; password: string } }) => {
          const email = args.input.email.trim().toLowerCase();
          const user: Document | null = await database.collection('users').findOne({ email });
          const valid = user && typeof user.password === 'string' && await bcrypt.compare(args.input.password, user.password);
          if (!valid || !user) throw new GraphQLError('Invalid credentials', { extensions: { code: 'UNAUTHENTICATED' } });
          const token = jwt.sign({ userId: String(user._id) }, jwtSecret, { expiresIn: '7d' });
          return { token, user: { ...user, id: String(user._id) } };
        },
      },
      CropRecommendation: { confidencePercentage: (parent: { confidence_percentage?: string }) => parent.confidence_percentage },
    },
  });
}
