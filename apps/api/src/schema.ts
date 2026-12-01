import { createSchema } from 'graphql-yoga';
import { GraphQLError } from 'graphql';
import { ObjectId, type Db, type Document } from 'mongodb';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { clearAssistantHistory, deleteAssistantMessage, mapAssistantMessage, sendAssistantMessage, type AssistantInput } from './assistant.js';
import { defaultAssistantProviders, type AssistantProviders } from './assistant-providers.js';
import { transitionOrder, type TransitionInput } from './order-transitions.js';

type Context = { userId: string | null };
const fail = (message: string, code = 'BAD_USER_INPUT') => new GraphQLError(message, { extensions: { code } });
const oid = (value: string, name = 'ID') => { if (!ObjectId.isValid(value)) throw fail(`Invalid ${name}`); return new ObjectId(value); };
const signedIn = (c: Context) => c.userId ? oid(c.userId, 'session') : (() => { throw fail('Sign in is required', 'UNAUTHENTICATED'); })();
const iso = (value: unknown) => value instanceof Date ? value.toISOString() : value ? String(value) : null;
const product = (row: Document) => ({ ...row, id: String(row._id), farmerId: row.farmerId ? String(row.farmerId) : null, description: row.description || '', unit: row.unit || 'kg', images: Array.isArray(row.images) ? row.images : [], pricePerKg: Number(row.pricePerKg), availableQuantityKg: Number(row.availableQuantityKg), totalQuantityKg: Number(row.totalQuantityKg ?? row.availableQuantityKg), createdAt: iso(row.createdAt ?? row.created_at), updatedAt: iso(row.updatedAt ?? row.createdAt ?? row.created_at) });
// Listing locations are stored as GeoJSON points ({ type: 'Point', coordinates: [lng, lat] }) under a 2dsphere index.
type LatLng = { lat: number; lng: number };
const validLatLng = (lat: unknown, lng: unknown): lat is number =>
  typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
/** Reads a stored GeoJSON point; returns null for missing or malformed values (some legacy rows hold `{}`). */
export const geoPoint = (value: unknown): LatLng | null => {
  const coordinates = value && typeof value === 'object' && (value as Document).type === 'Point' ? (value as Document).coordinates : null;
  if (!Array.isArray(coordinates)) return null;
  const [lng, lat] = coordinates;
  return validLatLng(lat, lng) ? { lat, lng } : null;
};
/**
 * Privacy: before an order is accepted, buyers only see the centre of a ~2 km grid cell containing the farm.
 * Snapping (not random jitter) means repeated requests cannot be averaged to recover the real point, and the
 * 2 km radius always covers the whole cell, so the true location is inside the circle shown.
 */
const APPROXIMATE_GRID_DEGREES = 0.02;
export const APPROXIMATE_RADIUS_METERS = 2000;
export const approximate = (point: LatLng) => ({
  lat: (Math.floor(point.lat / APPROXIMATE_GRID_DEGREES) + 0.5) * APPROXIMATE_GRID_DEGREES,
  lng: (Math.floor(point.lng / APPROXIMATE_GRID_DEGREES) + 0.5) * APPROXIMATE_GRID_DEGREES,
  radiusMeters: APPROXIMATE_RADIUS_METERS,
});
const isOrderParty = (row: Document, c: Context) => !!c.userId && [row.buyerId, row.farmerId].some(id => id && String(id) === c.userId);
const user = (row: Document) => ({ ...row, id: String(row._id), roles: Array.isArray(row.roles) ? row.roles.map((r: unknown) => String(r).toUpperCase()) : ['FARMER'] });
const crop = (row: Document) => {
  const instructions = row.detailedInstructions && typeof row.detailedInstructions === 'object' ? row.detailedInstructions as Document : {};
  const fertilizerApplications = instructions.fertilizerSchedule && typeof instructions.fertilizerSchedule === 'object'
    ? Object.entries(instructions.fertilizerSchedule as Document).map(([stage, values]) => ({ stage, entries: values && typeof values === 'object' && !Array.isArray(values) ? Object.entries(values as Document).map(([name, value]) => ({ name, value: String(value) })) : [{ name: 'amount', value: String(values) }] }))
    : [];
  return {
    id: String(row._id), cropKey: typeof row.cropKey === 'string' && row.cropKey.trim() ? row.cropKey : row.id == null ? String(row._id) : 'legacy-crop-' + String(row.id),
    name: typeof row.name === 'string' && row.name.trim() ? row.name : typeof row.cropKey === 'string' ? row.cropKey : 'Unnamed crop',
    scientificName: typeof row.scientificName === 'string' ? row.scientificName : null, type: typeof row.type === 'string' ? row.type : null, description: typeof row.description === 'string' ? row.description : null,
    suitability: typeof row.suitability === 'number' ? row.suitability : null, plantingTime: typeof row.plantingTime === 'string' ? row.plantingTime : null, harvestTime: typeof row.harvestTime === 'string' ? row.harvestTime : null, waterRequirement: typeof row.waterRequirement === 'string' ? row.waterRequirement : null,
    temperatureRange: row.temperatureRange && typeof row.temperatureRange === 'object' ? row.temperatureRange : null, phRange: row.phRange && typeof row.phRange === 'object' ? row.phRange : null, image: typeof row.image === 'string' ? row.image : null,
    legacyInstructions: { soilPreparation: typeof instructions.soilPreparation === 'string' ? instructions.soilPreparation : null, nurseryManagement: typeof instructions.nurseryManagement === 'string' ? instructions.nurseryManagement : null, planting: typeof instructions.planting === 'string' ? instructions.planting : null, seedRequirement: typeof instructions.seedRequirement === 'string' ? instructions.seedRequirement : null, care: typeof instructions.care === 'string' ? instructions.care : null, harvest: typeof instructions.harvest === 'string' ? instructions.harvest : null, yield: typeof instructions.yield === 'string' ? instructions.yield : null, pests: Array.isArray(instructions.pests) ? instructions.pests.filter((x: unknown): x is string => typeof x === 'string') : [], diseases: Array.isArray(instructions.diseases) ? instructions.diseases.filter((x: unknown): x is string => typeof x === 'string') : [], releasedVarieties: Array.isArray(instructions.releasedVarieties) ? instructions.releasedVarieties.filter((x: unknown): x is string => typeof x === 'string') : [], specialNotes: Array.isArray(instructions.specialNotes) ? instructions.specialNotes.filter((x: unknown): x is string => typeof x === 'string') : [], fertilizerApplications },
  };
};

export function createAppSchema(database: Db, jwtSecret: string, cropDatabase: Db = database, assistantProviders: AssistantProviders = defaultAssistantProviders()) {
  const pages = (limit: number, offset: number) => ({ skip: Math.max(0, offset), limit: Math.min(100, Math.max(1, limit)) });
  return createSchema<Context>({
    typeDefs: `
      enum UserRole { FARMER CUSTOMER MODERATOR ADMINISTRATOR }
      enum OrderStatus { PLACED ACCEPTED REJECTED FULFILLED CANCELLED EXPIRED }
      enum AssistantIntent { CROP_GUIDE MARKET_PRICE WEATHER DISEASE APP_HELP GENERAL }
      enum DiagnosisStatus { CLASSIFIED NON_PLANT }
      type AssistantSource { title: String!, url: String, observedAt: String }
      type AssistantMessage { id: ID!, question: String!, intent: AssistantIntent!, answer: String!, sources: [AssistantSource!]!, usedSearchFallback: Boolean!, source: String @deprecated(reason: "Use sources"), observedAt: String @deprecated(reason: "Use sources"), createdAt: String! }
      input DiagnosisInput { status: DiagnosisStatus!, crop: String, disease: String, cropConfidence: Float!, diseaseConfidence: Float, jointConfidence: Float!, modelBundleId: String! }
      enum AssistantLanguage { en si ta }
      input AssistantMessageInput { intent: AssistantIntent, question: String!, cropId: ID, location: String, diagnosis: DiagnosisInput, clientMutationId: String!, language: AssistantLanguage }
      type User { id: ID!, username: String!, name: String, email: String!, roles: [UserRole!]! }
      type AuthPayload { token: String!, user: User! }
      type Product { id: ID!, farmerId: ID, title: String!, description: String!, cropType: String!, pricePerKg: Float!, availableQuantityKg: Float!, totalQuantityKg: Float!, unit: String!, images: [String!]!, address: String, createdAt: String, updatedAt: String, "Exact farm location; only returned to the listing owner." location: GeoPoint, "Centre of a privacy area containing the farm, shown to everyone." approximateLocation: ApproximateLocation }
      type GeoPoint { lat: Float!, lng: Float! }
      type ApproximateLocation { lat: Float!, lng: Float!, radiusMeters: Int! }
      input LocationInput { lat: Float!, lng: Float! }
      type Category { id: ID!, name: String! }
      type Thread { id: ID!, title: String!, post_count: Int!, category: Category!, createdAt: String }
      type Post { id: ID!, threadId: ID!, content: String!, authorName: String!, createdAt: String! }
      type Range { min: Float, max: Float }
      type FertilizerEntry { name: String!, value: String! }
      type FertilizerApplication { stage: String!, entries: [FertilizerEntry!]! }
      type LegacyCropInstructions { soilPreparation: String, nurseryManagement: String, planting: String, seedRequirement: String, care: String, harvest: String, yield: String, pests: [String!]!, diseases: [String!]!, releasedVarieties: [String!]!, specialNotes: [String!]!, fertilizerApplications: [FertilizerApplication!]! }
      type Crop { id: ID!, cropKey: String!, name: String!, scientificName: String, type: String, description: String, suitability: Int, plantingTime: String, harvestTime: String, waterRequirement: String, temperatureRange: Range, phRange: Range, image: String, legacyInstructions: LegacyCropInstructions! }
      type Source { title: String!, url: String, reviewedAt: String }
      type CropGuide { id: ID!, cropId: ID!, stage: String, region: String, watering: String, guidance: String, source: Source, reviewedAt: String }
      type FertilizerGuide { id: ID!, cropId: ID!, stage: String, region: String, guidance: String, restrictions: String, source: Source, reviewedAt: String }
      type DiseaseGuide { id: ID!, cropId: ID!, diseaseKey: String!, title: String, summary: String, symptoms: String, management: String, imageUrl: String, contentStatus: String, source: Source, reviewedAt: String }
      type MarketPrice { id: ID!, cropId: ID!, marketId: String!, grade: String, unit: String!, currency: String!, min: Float, max: Float, average: Float, observationDate: String!, fetchedAt: String! }
      type Order { id: ID!, listing: Product!, quantityKg: Float!, unitPriceMinor: Int!, totalMinor: Int!, currency: String!, status: OrderStatus!, createdAt: String!, "Exact pickup location, revealed to the buyer and farmer once the order is accepted." pickupLocation: GeoPoint, "Buyer's display name; visible to the order's farmer and buyer." buyerName: String, "Buyer's email; only for the order's farmer, once accepted." buyerEmail: String, "Farmer's optional reason when declining." decisionReason: String, updatedAt: String }
      input TransitionOrderInput { id: ID!, status: OrderStatus!, "Optional decline reason shown to the buyer (max 200 characters)." reason: String, clientMutationId: String! }
      input LoginInput { email: String!, password: String! }
      input RegisterInput { username: String!, name: String, email: String!, password: String!, roles: [UserRole!] }
      input CreateListingInput { title: String!, description: String!, cropType: String!, pricePerKg: Float!, quantityKg: Float!, unit: String!, address: String, location: LocationInput, clientMutationId: String! }
      input PlaceOrderInput { listingId: ID!, quantityKg: Float!, clientMutationId: String! }
      input CreateQuestionInput { title: String!, body: String!, categoryName: String!, clientMutationId: String! }
      input CreateReplyInput { threadId: ID!, body: String!, clientMutationId: String! }
      type Query {
        me: User
        products(limit: Int = 20, offset: Int = 0): [Product!]!
        listings(limit: Int = 20, offset: Int = 0, cropType: String): [Product!]!
        myListings(limit: Int = 20, offset: Int = 0): [Product!]!
        myOrders(limit: Int = 20, offset: Int = 0): [Order!]!
        "Orders placed on the signed-in farmer's listings, newest first."
        incomingOrders(status: [OrderStatus!], limit: Int = 50, offset: Int = 0): [Order!]!
        threads(limit: Int = 10, offset: Int = 0): [Thread!]!
        posts(threadId: ID!, limit: Int = 50): [Post!]!
        crops(limit: Int = 50): [Crop!]!
        cropGuide(cropId: ID!, stage: String, region: String): CropGuide
        fertilizerGuide(cropId: ID!, stage: String, region: String): FertilizerGuide
        diseaseGuide(cropId: ID!, diseaseKey: String!): DiseaseGuide
        diseaseGuides(cropId: ID): [DiseaseGuide!]!
        marketPrices(cropId: ID, marketId: String, limit: Int = 30): [MarketPrice!]!
        assistantHistory: [AssistantMessage!]!
      }
      type Mutation {
        register(input: RegisterInput!): AuthPayload!
        login(input: LoginInput!): AuthPayload!
        createListing(input: CreateListingInput!): Product!
        placeOrder(input: PlaceOrderInput!): Order!
        transitionOrder(input: TransitionOrderInput!): Order!
        createQuestion(input: CreateQuestionInput!): Thread!
        createReply(input: CreateReplyInput!): Post!
        sendAssistantMessage(input: AssistantMessageInput!): AssistantMessage!
        deleteAssistantMessage(id: ID!): Boolean!
        clearAssistantHistory: Int!
      }
    `,
    resolvers: {
      Query: {
        assistantHistory: async (_: unknown, __: unknown, context: Context) => { const userId = signedIn(context); return (await database.collection('assistantMessages').find({ userId }).sort({ createdAt: -1 }).limit(30).toArray()).reverse().map(mapAssistantMessage); },
        me: async (_: unknown, __: unknown, c: Context) => { if (!c.userId) return null; const row = await database.collection('users').findOne({ _id: oid(c.userId) }); return row ? user(row) : null; },
        products: async (_: unknown, a: { limit: number; offset: number }) => { const p = pages(a.limit, a.offset); return database.collection('products').find({ availableQuantityKg: { $gt: 0 } }).sort({ createdAt: -1 }).skip(p.skip).limit(p.limit).toArray().then(rows => rows.map(product)); },
        listings: async (_: unknown, a: { limit: number; offset: number; cropType?: string }) => { const p = pages(a.limit, a.offset); return database.collection('products').find({ availableQuantityKg: { $gt: 0 }, ...(a.cropType ? { cropType: a.cropType } : {}) }).sort({ createdAt: -1 }).skip(p.skip).limit(p.limit).toArray().then(rows => rows.map(product)); },
        myListings: async (_: unknown, a: { limit: number; offset: number }, c: Context) => { const p = pages(a.limit, a.offset); return database.collection('products').find({ farmerId: signedIn(c) }).sort({ createdAt: -1 }).skip(p.skip).limit(p.limit).toArray().then(rows => rows.map(product)); },
        myOrders: async (_: unknown, a: { limit: number; offset: number }, c: Context) => { const p = pages(a.limit, a.offset); return database.collection('orders').find({ buyerId: signedIn(c) }).sort({ createdAt: -1 }).skip(p.skip).limit(p.limit).toArray(); },
        incomingOrders: async (_: unknown, a: { status?: string[] | null; limit: number; offset: number }, c: Context) => {
          const p = pages(a.limit, a.offset);
          const filter = { farmerId: signedIn(c), ...(a.status?.length ? { status: { $in: a.status } } : {}) };
          return database.collection('orders').find(filter).sort({ createdAt: -1 }).skip(p.skip).limit(p.limit).toArray();
        },
        threads: async (_: unknown, a: { limit: number; offset: number }) => { const p = pages(a.limit, a.offset); const rows = await database.collection('threads').aggregate([{ $sort: { last_updated: -1 } }, { $skip: p.skip }, { $limit: p.limit }, { $lookup: { from: 'categories', localField: 'category_id', foreignField: '_id', as: 'categories' } }, { $lookup: { from: 'posts', localField: '_id', foreignField: 'thread_id', as: 'postRows' } }]).toArray(); return rows.filter(x => x.categories[0]).map(x => ({ id: String(x._id), title: x.title, post_count: x.postRows.length, category: { id: String(x.categories[0]._id), name: x.categories[0].name }, createdAt: iso(x.created_at) })); },
        posts: async (_: unknown, a: { threadId: string; limit: number }) => { const rows = await database.collection('posts').aggregate([{ $match: { thread_id: oid(a.threadId, 'thread') } }, { $sort: { created_at: 1 } }, { $limit: Math.min(100, Math.max(1, a.limit)) }, { $lookup: { from: 'users', localField: 'user_id', foreignField: '_id', as: 'authors' } }]).toArray(); return rows.map(x => ({ id: String(x._id), threadId: String(x.thread_id), content: x.content, authorName: x.authors[0]?.name || x.authors[0]?.username || 'Farmer', createdAt: iso(x.created_at) || new Date().toISOString() })); },
        crops: async (_: unknown, a: { limit: number }) => cropDatabase.collection('crops').find({}).sort({ name: 1, cropKey: 1 }).limit(Math.min(100, Math.max(1, a.limit))).toArray().then(rows => rows.map(crop)),
        cropGuide: (_: unknown, a: Record<string, string | undefined>) => guide(database, 'cropGuides', a),
        fertilizerGuide: (_: unknown, a: Record<string, string | undefined>) => guide(database, 'fertilizerGuides', a),
        diseaseGuide: (_: unknown, a: Record<string, string | undefined>) => guide(database, 'diseaseGuides', a),
        diseaseGuides: async (_: unknown, a: { cropId?: string }) => (await database.collection('diseaseGuides').find(a.cropId ? { cropId: oid(a.cropId, 'crop') } : {}).sort({ title: 1 }).toArray()).map(row => ({ ...row, id: String(row._id), cropId: String(row.cropId), reviewedAt: iso(row.reviewedAt), source: row.source || null })),
        marketPrices: async (_: unknown, a: { cropId?: string; marketId?: string; limit: number }) => database.collection('marketPrices').find({ ...(a.cropId ? { cropId: oid(a.cropId, 'crop') } : {}), ...(a.marketId ? { marketId: a.marketId } : {}) }).sort({ observationDate: -1 }).limit(Math.min(100, Math.max(1, a.limit))).toArray().then(rows => rows.map(x => ({ ...x, id: String(x._id), cropId: String(x.cropId), min: x.min == null ? null : Number(x.min), max: x.max == null ? null : Number(x.max), average: x.average == null ? null : Number(x.average), observationDate: iso(x.observationDate) || '', fetchedAt: iso(x.fetchedAt) || '' }))),
      },
      Mutation: {
        sendAssistantMessage: (_: unknown, args: { input: AssistantInput }, context: Context) => sendAssistantMessage(database, cropDatabase, assistantProviders, signedIn(context), args.input),
        deleteAssistantMessage: (_: unknown, args: { id: string }, context: Context) => deleteAssistantMessage(database, signedIn(context), args.id),
        clearAssistantHistory: (_: unknown, __: unknown, context: Context) => clearAssistantHistory(database, signedIn(context)),
        register: async (_: unknown, a: { input: { username: string; name?: string; email: string; password: string; roles?: string[] } }) => { const x = a.input; const username = x.username.trim(); const email = x.email.trim().toLowerCase(); if (!/^[a-zA-Z0-9_-]{3,30}$/.test(username) || !/^\S+@\S+\.\S+$/.test(email) || x.password.length < 8 || x.password.length > 128) throw fail('Enter a valid username, email, and password of 8–128 characters'); const roles = [...new Set(x.roles?.length ? x.roles : ['FARMER'])]; try { const result = await database.collection('users').insertOne({ username, name: x.name?.trim() || null, email, password: await bcrypt.hash(x.password, 12), roles: roles.map(r => r.toLowerCase()), createdAt: new Date() }); const account = { id: String(result.insertedId), username, name: x.name?.trim() || null, email, roles }; return { token: jwt.sign({ userId: account.id }, jwtSecret, { expiresIn: '7d' }), user: account }; } catch (e: unknown) { if (typeof e === 'object' && e && 'code' in e && e.code === 11000) throw fail('An account with that email or username already exists', 'CONFLICT'); throw e; } },
        login: async (_: unknown, a: { input: { email: string; password: string } }) => { const row = await database.collection('users').findOne({ email: a.input.email.trim().toLowerCase() }); if (!row || typeof row.password !== 'string' || !await bcrypt.compare(a.input.password, row.password)) throw fail('Invalid credentials', 'UNAUTHENTICATED'); return { token: jwt.sign({ userId: String(row._id) }, jwtSecret, { expiresIn: '7d' }), user: user(row) }; },
        createListing: async (_: unknown, a: { input: { title: string; description: string; cropType: string; pricePerKg: number; quantityKg: number; unit: string; address?: string; location?: LatLng | null; clientMutationId: string } }, c: Context) => { const farmerId = signedIn(c); const x = a.input; if (!x.clientMutationId || x.title.trim().length < 2 || x.description.trim().length < 2 || x.pricePerKg < 0 || x.quantityKg <= 0 || !x.unit.trim()) throw fail('Listing details are invalid'); if (x.location && !validLatLng(x.location.lat, x.location.lng)) throw fail('Listing location is invalid'); const found = await database.collection('products').findOne({ farmerId, clientMutationId: x.clientMutationId }); if (found) return product(found); const now = new Date(); const row = { farmerId, clientMutationId: x.clientMutationId, title: x.title.trim(), description: x.description.trim(), cropType: x.cropType.trim(), pricePerKg: x.pricePerKg, totalQuantityKg: x.quantityKg, availableQuantityKg: x.quantityKg, unit: x.unit.trim(), address: x.address?.trim() || null, ...(x.location ? { location: { type: 'Point', coordinates: [x.location.lng, x.location.lat] } } : {}), images: [], createdAt: now, updatedAt: now }; const result = await database.collection('products').insertOne(row); return product({ _id: result.insertedId, ...row }); },
        placeOrder: async (_: unknown, a: { input: { listingId: string; quantityKg: number; clientMutationId: string } }, c: Context) => { const buyerId = signedIn(c); const x = a.input; if (!x.clientMutationId || x.quantityKg <= 0) throw fail('Order quantity and request ID are required'); const duplicate = await database.collection('orders').findOne({ buyerId, clientMutationId: x.clientMutationId }); if (duplicate) return duplicate; const listingId = oid(x.listingId, 'listing'); const listing = await database.collection('products').findOneAndUpdate({ _id: listingId, farmerId: { $ne: buyerId }, availableQuantityKg: { $gte: x.quantityKg } }, { $inc: { availableQuantityKg: -x.quantityKg }, $set: { updatedAt: new Date() } }, { returnDocument: 'after' }); if (!listing) { const current = await database.collection('products').findOne({ _id: listingId }); if (!current) throw fail('Listing not found', 'NOT_FOUND'); if (current.farmerId?.equals?.(buyerId)) throw fail('You cannot order your own listing', 'FORBIDDEN'); throw fail('This listing does not have enough stock for that quantity', 'OUT_OF_STOCK'); } const now = new Date(); const order = { buyerId, farmerId: listing.farmerId, listingId, clientMutationId: x.clientMutationId, quantityKg: x.quantityKg, unitPriceMinor: Math.round(Number(listing.pricePerKg) * 100), totalMinor: Math.round(Number(listing.pricePerKg) * x.quantityKg * 100), currency: 'LKR', status: 'PLACED', createdAt: now, updatedAt: now, listingSnapshot: product(listing) }; const result = await database.collection('orders').insertOne(order); return { _id: result.insertedId, ...order, listing: product(listing) }; },
        transitionOrder: (_: unknown, a: { input: TransitionInput }, c: Context) => transitionOrder(database, signedIn(c), a.input),
        createQuestion: async (_: unknown, a: { input: { title: string; body: string; categoryName: string; clientMutationId: string } }, c: Context) => { const userId = signedIn(c); const x = a.input; if (x.title.trim().length < 3 || x.body.trim().length < 3 || x.categoryName.trim().length < 2 || !x.clientMutationId) throw fail('Question title, details, category, and request ID are required'); const exists = await database.collection('threads').findOne({ user_id: userId, clientMutationId: x.clientMutationId }); if (exists) return thread(database, exists); const category = await database.collection('categories').findOneAndUpdate({ name: x.categoryName.trim() }, { $setOnInsert: { name: x.categoryName.trim(), created_at: new Date() } }, { upsert: true, returnDocument: 'after' }); const now = new Date(); const insert = await database.collection('threads').insertOne({ user_id: userId, category_id: category!._id, clientMutationId: x.clientMutationId, title: x.title.trim(), created_at: now, last_updated: now, is_locked: false }); await database.collection('posts').insertOne({ thread_id: insert.insertedId, user_id: userId, content: x.body.trim(), created_at: now, image_urls: [] }); return { id: String(insert.insertedId), title: x.title.trim(), post_count: 1, category: { id: String(category!._id), name: category!.name }, createdAt: now.toISOString() }; },
        createReply: async (_: unknown, a: { input: { threadId: string; body: string; clientMutationId: string } }, c: Context) => { const userId = signedIn(c); const x = a.input; if (x.body.trim().length < 2 || !x.clientMutationId) throw fail('Reply and request ID are required'); const threadId = oid(x.threadId, 'thread'); const active = await database.collection('threads').findOne({ _id: threadId, is_locked: { $ne: true } }); if (!active) throw fail('Thread is unavailable', 'NOT_FOUND'); const exists = await database.collection('posts').findOne({ user_id: userId, clientMutationId: x.clientMutationId }); if (exists) return post(database, exists); const now = new Date(); const result = await database.collection('posts').insertOne({ thread_id: threadId, user_id: userId, clientMutationId: x.clientMutationId, content: x.body.trim(), created_at: now, image_urls: [] }); await database.collection('threads').updateOne({ _id: threadId }, { $set: { last_updated: now } }); return { id: String(result.insertedId), threadId: String(threadId), content: x.body.trim(), authorName: 'You', createdAt: now.toISOString() }; },
      },
      Product: {
        location: (row: Document, _: unknown, c: Context) => (c.userId && row.farmerId === c.userId ? geoPoint(row.location) : null),
        approximateLocation: (row: Document) => { const point = geoPoint(row.location); return point ? approximate(point) : null; },
      },
      // Order rows come straight from MongoDB: map `_id` to the GraphQL `id` and serialize dates as ISO strings.
      Order: {
        id: (row: Document) => String(row._id),
        createdAt: (row: Document) => iso(row.createdAt),
        listing: async (row: Document) => row.listing || row.listingSnapshot || product((await database.collection('products').findOne({ _id: row.listingId }))!),
        pickupLocation: async (row: Document, _: unknown, c: Context) => {
          if (!['ACCEPTED', 'FULFILLED'].includes(row.status) || !c.userId) return null;
          const party = [row.buyerId, row.farmerId].some(id => id && String(id) === c.userId);
          if (!party) return null;
          const snapshot = row.listing ?? row.listingSnapshot;
          return geoPoint(snapshot?.location) ?? geoPoint((await database.collection('products').findOne({ _id: row.listingId }, { projection: { location: 1 } }))?.location);
        },
        buyerName: async (row: Document, _: unknown, c: Context) => {
          if (!isOrderParty(row, c)) return null;
          const buyer = await database.collection('users').findOne({ _id: row.buyerId }, { projection: { name: 1, username: 1 } });
          return buyer?.name || buyer?.username || 'Buyer';
        },
        // Contact details stay private until the farmer commits to the order (AGENTS.md §11).
        buyerEmail: async (row: Document, _: unknown, c: Context) => {
          if (!c.userId || String(row.farmerId) !== c.userId || !['ACCEPTED', 'FULFILLED'].includes(row.status)) return null;
          const buyer = await database.collection('users').findOne({ _id: row.buyerId }, { projection: { email: 1 } });
          return typeof buyer?.email === 'string' ? buyer.email : null;
        },
        decisionReason: (row: Document) => (typeof row.decisionReason === 'string' ? row.decisionReason : null),
        updatedAt: (row: Document) => iso(row.updatedAt ?? row.createdAt),
      },
      AssistantMessage: { source: (row: { sources?: { title: string }[] }) => row.sources?.[0]?.title || null, observedAt: (row: { sources?: { observedAt?: string | null }[] }) => row.sources?.[0]?.observedAt || null },
    },
  });
}
async function guide(db: Db, collection: string, args: Record<string, string | undefined>) { const filter: Record<string, unknown> = { cropId: oid(args.cropId!, 'crop') }; if (args.stage) filter.stage = args.stage; if (args.region) filter.region = args.region; if (args.diseaseKey) filter.diseaseKey = args.diseaseKey; const row = await db.collection(collection).findOne(filter); return row ? { ...row, id: String(row._id), cropId: String(row.cropId), reviewedAt: iso(row.reviewedAt), source: row.source || null } : null; }
async function thread(db: Db, row: Document) { const category = await db.collection('categories').findOne({ _id: row.category_id }); const count = await db.collection('posts').countDocuments({ thread_id: row._id }); return { id: String(row._id), title: row.title, post_count: count, category: { id: String(category?._id), name: category?.name || 'General' }, createdAt: iso(row.created_at) }; }
async function post(db: Db, row: Document) { const author = await db.collection('users').findOne({ _id: row.user_id }); return { id: String(row._id), threadId: String(row.thread_id), content: row.content, authorName: author?.name || author?.username || 'Farmer', createdAt: iso(row.created_at) || new Date().toISOString() }; }
