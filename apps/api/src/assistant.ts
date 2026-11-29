import { createHash } from 'node:crypto';
import { GraphQLError } from 'graphql';
import { ObjectId, type Db, type Document } from 'mongodb';

export type AssistantIntent = 'CROP_GUIDE' | 'MARKET_PRICE' | 'WEATHER' | 'DISEASE' | 'APP_HELP';
export type AssistantInput = { intent: AssistantIntent; question: string; cropId?: string | null; clientMutationId: string };

const invalid = (message: string, code = 'BAD_USER_INPUT') => new GraphQLError(message, { extensions: { code } });
const response = (answer: string, source?: string | null, observedAt?: string | null) => ({ answer, source: source || null, observedAt: observedAt || null });

export async function answerAssistant(database: Db, input: AssistantInput) {
  if (input.intent === 'APP_HELP') return response('Use Home to explore crops, Market to view listings, Scan to check a leaf, and Community to ask other farmers.');
  if (input.intent === 'WEATHER') return response('Weather forecasts are not connected yet. Please check a trusted local weather service.');
  if (input.intent === 'DISEASE') return response('Open the Scan tab to analyze a leaf on your device. The result is not a confirmed diagnosis; consult an agricultural expert if you are uncertain.');
  if (!input.cropId || !ObjectId.isValid(input.cropId)) throw invalid('Select a crop first.');
  const cropId = new ObjectId(input.cropId);
  if (input.intent === 'CROP_GUIDE') {
    const guide = await database.collection('cropGuides').findOne({ cropId, reviewedAt: { $exists: true, $ne: null }, 'source.title': { $type: 'string' } });
    if (!guide || typeof guide.guidance !== 'string' || !guide.guidance.trim()) return response('No reviewed crop guide is available for this crop yet.');
    return response(guide.guidance.slice(0, 2000), guide.source.title, guide.reviewedAt instanceof Date ? guide.reviewedAt.toISOString() : String(guide.reviewedAt));
  }
  if (input.intent === 'MARKET_PRICE') {
    const prices = await database.collection('marketPrices').find({ cropId, average: { $type: 'number' }, observationDate: { $exists: true, $ne: null }, sourceId: { $exists: true, $ne: null } }).sort({ observationDate: -1 }).limit(1).toArray();
    const price = prices[0];
    if (!price || !Number.isFinite(price.average) || typeof price.marketId !== 'string' || typeof price.unit !== 'string' || typeof price.currency !== 'string') return response('No sourced market price is available for this crop yet.');
    const date = price.observationDate instanceof Date ? price.observationDate.toISOString() : String(price.observationDate);
    return response(`${price.marketId}: ${price.currency} ${price.average} per ${price.unit}${price.grade ? ` (${String(price.grade)})` : ''}. This is an observation, not a current quote.`, String(price.sourceId), date);
  }
  throw invalid('Unsupported assistant request.');
}

export async function sendAssistantMessage(database: Db, userId: ObjectId, input: AssistantInput) {
  const question = input.question.trim();
  if (!question || question.length > 1000 || !/^[A-Za-z0-9-]{8,100}$/.test(input.clientMutationId)) throw invalid('Enter a question of up to 1000 characters and a valid request ID.');
  const id = createHash('sha256').update(`${userId}:${input.clientMutationId}`).digest('hex');
  const collection = database.collection('assistantMessages');
  const existing = await collection.findOne({ _id: id as unknown as ObjectId, userId });
  if (existing) {
    if (existing.question !== question || existing.intent !== input.intent || (existing.cropId || null) !== (input.cropId || null)) throw invalid('Request ID already used for a different message.', 'CONFLICT');
    return mapAssistantMessage(existing);
  }
  const reply = await answerAssistant(database, input);
  const row = { _id: id as unknown as ObjectId, userId, question, intent: input.intent, cropId: input.cropId || null, ...reply, createdAt: new Date() };
  await collection.updateOne({ _id: row._id }, { $setOnInsert: row }, { upsert: true });
  const saved = await collection.findOne({ _id: row._id, userId });
  if (!saved) throw invalid('Could not save the message.', 'INTERNAL_SERVER_ERROR');
  if (saved.question !== question || saved.intent !== input.intent || (saved.cropId || null) !== (input.cropId || null)) throw invalid('Request ID already used for a different message.', 'CONFLICT');
  return mapAssistantMessage(saved);
}

export function mapAssistantMessage(row: Document) {
  return { id: String(row._id), question: row.question, intent: row.intent, answer: row.answer, source: row.source, observedAt: row.observedAt, createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt) };
}
