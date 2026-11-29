import { createHash } from 'node:crypto';
import { GraphQLError } from 'graphql';
import { ObjectId, type Db, type Document } from 'mongodb';
import type { AssistantProviders, AssistantSearchContext, AssistantSource } from './assistant-providers.js';
import { cropAliases, modelBundleId, validDiagnosis } from './plant-model-contract.js';

export type AssistantIntent = 'CROP_GUIDE' | 'MARKET_PRICE' | 'WEATHER' | 'DISEASE' | 'APP_HELP';
export type DiagnosisInput = {
  status: 'CLASSIFIED' | 'NON_PLANT'; crop?: string | null; disease?: string | null;
  cropConfidence: number; diseaseConfidence?: number | null; jointConfidence: number; modelBundleId: string;
};
export type AssistantInput = {
  intent: AssistantIntent; question: string; cropId?: string | null; location?: string | null;
  diagnosis?: DiagnosisInput | null; clientMutationId: string;
};
export type AssistantAnswer = { answer: string; sources: AssistantSource[]; usedSearchFallback: boolean };

const invalid = (message: string, code = 'BAD_USER_INPUT') => new GraphQLError(message, { extensions: { code } });
const answer = (message: string, sources: AssistantSource[] = [], usedSearchFallback = false): AssistantAnswer => ({ answer: message, sources, usedSearchFallback });
const clean = (value: string) => value.replace(/_/g, ' ').trim();
const iso = (value: unknown) => value instanceof Date ? value.toISOString() : value == null ? null : String(value);
const searchTerm = (value: string) => value.replace(/["\r\n]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);

export function weatherLocationFromQuestion(question: string) {
  const match = question.trim().match(/\b(?:weather|forecast)(?:\s+(?:conditions?|prediction))?(?:\s+be)?\s+(?:in|for|at|of)\s+([^?!.]+)/i);
  if (!match) return null;
  const location = match[1]
    .replace(/\s+(?:today|tomorrow|tonight|now|this\s+(?:morning|afternoon|evening|week))\b.*$/i, '')
    .replace(/[,;:]\s*$/, '')
    .trim();
  return location && location.length <= 120 ? location : null;
}

const canonicalWeatherLocation = (location: string) => location.replace(/\brathnapura\b/gi, 'Ratnapura');

async function cropRecord(cropDatabase: Db, cropId: string) {
  if (!ObjectId.isValid(cropId)) throw invalid('Select a valid crop.');
  return cropDatabase.collection('crops').findOne({ _id: new ObjectId(cropId) });
}

const normalized = (value: unknown) => typeof value === 'string' ? value.toLowerCase().replace(/[^a-z0-9]/g, '') : '';

async function diagnosedCropRecord(cropDatabase: Db, cropId: string | null | undefined, modelCrop: string) {
  const aliases = cropAliases[modelCrop] || [modelCrop];
  const matches = (row: Document | null) => Boolean(row && aliases.some(alias => [row.name, row.cropKey].some(value => normalized(value) === normalized(alias))));
  if (cropId) {
    const selected = await cropRecord(cropDatabase, cropId);
    if (!matches(selected)) throw invalid('The selected crop does not match the diagnosis.', 'BAD_USER_INPUT');
    return selected;
  }
  const pattern = `^(?:${aliases.join('|')})$`;
  return cropDatabase.collection('crops').findOne({
    $or: [
      { name: { $regex: pattern, $options: 'i' } },
      { cropKey: { $regex: pattern, $options: 'i' } },
    ],
  });
}

async function searchFallback(providers: AssistantProviders, query: string, unavailable: string, context: AssistantSearchContext = 'GENERAL') {
  try {
    const result = await providers.search.search(query, context);
    if (result) return { ...result, usedSearchFallback: true };
    const noResults = context === 'AGRICULTURE_MARKET'
      ? 'No relevant Sri Lankan agricultural price source was found. Try a local market name or check an official market bulletin.'
      : 'Tavily search fallback is not configured or returned no relevant results.';
    return answer(`${unavailable} ${noResults}`);
  } catch {
    return answer(`${unavailable} Tavily search fallback is currently unavailable.`);
  }
}

export async function answerAssistant(database: Db, cropDatabase: Db, providers: AssistantProviders, input: AssistantInput): Promise<AssistantAnswer> {
  if (input.intent === 'APP_HELP') return answer('Use Home to explore crops, Market to view listings, Scan to check a leaf, Community to ask farmers, and Assistant for sourced guidance.');

  if (input.intent === 'WEATHER') {
    const suppliedLocation = input.location?.trim() || weatherLocationFromQuestion(input.question);
    const location = suppliedLocation ? canonicalWeatherLocation(suppliedLocation) : null;
    if (!location || location.length > 120) throw invalid('Enter a town or district, or include it in your weather question.');
    try {
      const result = await providers.weather.forecast(location);
      if (result) return { ...result, usedSearchFallback: false };
    } catch { /* Fallback below. */ }
    return searchFallback(providers, `weather forecast ${location} Sri Lanka`, 'The weather provider did not return a forecast.');
  }

  if (input.intent === 'DISEASE') {
    const diagnosis = input.diagnosis;
    if (!diagnosis) throw invalid('Run the on-device leaf scan first.');
    if (diagnosis.modelBundleId !== modelBundleId) throw invalid('The diagnosis model bundle is not supported.', 'UNSUPPORTED_MODEL');
    for (const score of [diagnosis.cropConfidence, diagnosis.jointConfidence, diagnosis.diseaseConfidence].filter(value => value != null)) {
      if (typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 1) throw invalid('Diagnosis scores are invalid.');
    }
    if (diagnosis.status === 'NON_PLANT') return answer('The on-device model did not identify a supported plant. Take another clear leaf photo in good light. No image was uploaded.');
    if (!diagnosis.crop || !diagnosis.disease || !validDiagnosis(diagnosis.crop, diagnosis.disease)) throw invalid('Diagnosis labels do not match the supported model bundle.', 'UNSUPPORTED_MODEL');
    const confidenceText = `The on-device model predicted ${clean(diagnosis.crop)} / ${clean(diagnosis.disease)} with ${(diagnosis.jointConfidence * 100).toFixed(1)}% joint model confidence. This is not a confirmed diagnosis.`;
    if (diagnosis.jointConfidence < 0.5) return answer(`${confidenceText} The result is uncertain. Retake the photo or ask an agricultural expert before choosing treatment.`);
    const crop = await diagnosedCropRecord(cropDatabase, input.cropId, diagnosis.crop);
    const guide = crop?._id
      ? await database.collection('diseaseGuides').findOne({
          cropId: crop._id,
          diseaseKey: diagnosis.disease,
          reviewedAt: { $exists: true, $ne: null },
          'source.title': { $type: 'string' },
        })
      : null;
    if (guide && (typeof guide.symptoms === 'string' || typeof guide.management === 'string')) {
      const details = [typeof guide.symptoms === 'string' ? `Symptoms: ${guide.symptoms}` : null, typeof guide.management === 'string' ? `Reviewed management: ${guide.management}` : null].filter(Boolean).join('\n');
      return answer(`${confidenceText}\n${details}`.slice(0, 2500), [{ title: String(guide.source.title), url: typeof guide.source.url === 'string' ? guide.source.url : null, observedAt: iso(guide.reviewedAt) }]);
    }
    return searchFallback(providers, `${clean(diagnosis.crop)} ${clean(diagnosis.disease)} disease management Sri Lanka agriculture`, `${confidenceText} No reviewed disease guide is stored for this result.`);
  }

  if (!input.cropId) throw invalid('Select a crop first.');
  const crop = await cropRecord(cropDatabase, input.cropId);
  if (!crop) throw invalid('The selected crop was not found.', 'NOT_FOUND');
  const cropName = typeof crop.name === 'string' ? crop.name : typeof crop.cropKey === 'string' ? crop.cropKey : 'crop';

  if (input.intent === 'CROP_GUIDE') {
    const guide = await database.collection('cropGuides').findOne({ cropId: crop._id, reviewedAt: { $exists: true, $ne: null }, 'source.title': { $type: 'string' } });
    if (guide && typeof guide.guidance === 'string' && guide.guidance.trim()) {
      return answer(guide.guidance.slice(0, 2000), [{ title: String(guide.source.title), url: typeof guide.source.url === 'string' ? guide.source.url : null, observedAt: iso(guide.reviewedAt) }]);
    }
    return searchFallback(providers, `${cropName} cultivation guide Sri Lanka Department of Agriculture`, `No reviewed crop guide is stored for ${cropName}.`);
  }

  if (input.intent === 'MARKET_PRICE') {
    const price = (await database.collection('marketPrices').find({ cropId: crop._id, average: { $type: 'number' }, observationDate: { $exists: true, $ne: null }, sourceId: { $exists: true, $ne: null } }).sort({ observationDate: -1 }).limit(1).toArray())[0];
    if (price && Number.isFinite(price.average) && typeof price.marketId === 'string' && typeof price.unit === 'string' && typeof price.currency === 'string') {
      const date = iso(price.observationDate);
      return answer(`${price.marketId}: ${price.currency} ${price.average} per ${price.unit}${price.grade ? ` (${String(price.grade)})` : ''}. Observed ${date?.slice(0, 10)}; this is not a live quote.`, [{ title: String(price.sourceId), observedAt: date }]);
    }
    const produce = searchTerm(cropName);
    const query = `Agriculture context only: latest official Sri Lanka wholesale or farm-gate market price for the agricultural crop "${produce}", in LKR per kg. Prefer HARTI or government produce-market bulletins. Exclude Apple electronics, iPhone, smartphones, computers, and consumer devices.`;
    return searchFallback(providers, query, `No sourced market price is stored for ${cropName}.`, 'AGRICULTURE_MARKET');
  }

  throw invalid('Unsupported assistant request.');
}

export async function sendAssistantMessage(database: Db, cropDatabase: Db, providers: AssistantProviders, userId: ObjectId, input: AssistantInput) {
  const question = input.question.trim();
  if (!question || question.length > 1000 || !/^[A-Za-z0-9-]{8,100}$/.test(input.clientMutationId)) throw invalid('Enter a question of up to 1000 characters and a valid request ID.');
  const collection = database.collection('assistantMessages');
  const recent = await collection.countDocuments({ userId, createdAt: { $gte: new Date(Date.now() - 60_000) } }, { limit: 11 });
  if (recent >= 10) throw invalid('Too many assistant requests. Try again in one minute.', 'RATE_LIMITED');
  const id = createHash('sha256').update(`${userId}:${input.clientMutationId}`).digest('hex');
  const signature = JSON.stringify({ question, intent: input.intent, cropId: input.cropId || null, location: input.location || null, diagnosis: input.diagnosis || null });
  const existing = await collection.findOne({ _id: id as unknown as ObjectId, userId });
  if (existing) {
    if (existing.signature !== signature) throw invalid('Request ID already used for a different message.', 'CONFLICT');
    return mapAssistantMessage(existing);
  }
  const reply = await answerAssistant(database, cropDatabase, providers, { ...input, question });
  const row = { _id: id as unknown as ObjectId, userId, signature, question, intent: input.intent, cropId: input.cropId || null, location: input.location || null, diagnosis: input.diagnosis || null, ...reply, createdAt: new Date() };
  await collection.updateOne({ _id: row._id }, { $setOnInsert: row }, { upsert: true });
  const saved = await collection.findOne({ _id: row._id, userId });
  if (!saved) throw invalid('Could not save the message.', 'INTERNAL_SERVER_ERROR');
  if (saved.signature !== signature) throw invalid('Request ID already used for a different message.', 'CONFLICT');
  return mapAssistantMessage(saved);
}

export async function deleteAssistantMessage(database: Db, userId: ObjectId, id: string) {
  if (!/^[a-f0-9]{64}$/.test(id)) throw invalid('Invalid assistant message ID.');
  const result = await database.collection('assistantMessages').deleteOne({ _id: id as unknown as ObjectId, userId });
  return result.deletedCount === 1;
}

export async function clearAssistantHistory(database: Db, userId: ObjectId) {
  const result = await database.collection('assistantMessages').deleteMany({ userId });
  return result.deletedCount;
}

export function mapAssistantMessage(row: Document) {
  return {
    id: String(row._id), question: row.question, intent: row.intent, answer: row.answer,
    sources: Array.isArray(row.sources) ? row.sources : [], usedSearchFallback: Boolean(row.usedSearchFallback),
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
  };
}
