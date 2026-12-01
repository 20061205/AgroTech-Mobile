import { createHash } from 'node:crypto';
import { GraphQLError } from 'graphql';
import { ObjectId, type Db, type Document } from 'mongodb';
import type { AssistantProviders, AssistantSearchContext, AssistantSource } from './assistant-providers.js';
import { cropAliases, modelBundleId, validDiagnosis } from './plant-model-contract.js';
import { assistantText, type AssistantLanguage } from './assistant-language.js';
import { validAssistantRewrite } from './assistant-llm.js';
import { classifyAssistantQuestion } from './assistant-routing.js';

export type AssistantIntent = 'CROP_GUIDE' | 'MARKET_PRICE' | 'WEATHER' | 'DISEASE' | 'APP_HELP' | 'GENERAL';
export type DiagnosisInput = {
  status: 'CLASSIFIED' | 'NON_PLANT'; crop?: string | null; disease?: string | null;
  cropConfidence: number; diseaseConfidence?: number | null; jointConfidence: number; modelBundleId: string;
};
export type AssistantInput = {
  intent?: AssistantIntent | null; question: string; cropId?: string | null; location?: string | null;
  diagnosis?: DiagnosisInput | null; clientMutationId: string; language?: AssistantLanguage | null;
};
export type AssistantAnswer = { answer: string; sources: AssistantSource[]; usedSearchFallback: boolean };

const invalid = (message: string, code = 'BAD_USER_INPUT') => new GraphQLError(message, { extensions: { code } });
const answer = (message: string, sources: AssistantSource[] = [], usedSearchFallback = false): AssistantAnswer => ({ answer: message, sources, usedSearchFallback });
const clean = (value: string) => value.replace(/_/g, ' ').trim();
const iso = (value: unknown) => value instanceof Date ? value.toISOString() : value == null ? null : String(value);
const searchTerm = (value: string) => value.replace(/["\r\n]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);

export function weatherLocationFromQuestion(question: string) {
  const match = question.trim().match(/\b(?:weather|forecast|rain(?:ing|fall)?|temperature|humidity)\b[^?!.]{0,40}?\s+(?:in|for|at|of|to|near)\s+([^?!.]+)/i);
  if (!match) return null;
  const location = match[1]
    .replace(/\s+(?:today|tomorrow|tonight|now|this\s+(?:morning|afternoon|evening|week))\b.*$/i, '')
    .replace(/[,;:]\s*$/, '')
    .trim();
  return location && location.length <= 120 ? location : null;
}

const canonicalWeatherLocation = (location: string) => location
  .replace(/^rathnapura(?=\s*(?:,|$))/i, 'Ratnapura')
  .replace(/^bala?ngoda(?=\s*(?:,|$))/i, 'Balangoda');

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

async function searchFallback(providers: AssistantProviders, query: string, unavailable: string, language: AssistantLanguage, context: AssistantSearchContext = 'GENERAL') {
  try {
    const result = await providers.search.search(query, context, language);
    if (result) return { ...result, usedSearchFallback: true };
    const noResults = context === 'AGRICULTURE_MARKET'
      ? assistantText(language, 'No relevant Sri Lankan agricultural price source was found. Try a local market name or check an official market bulletin.', 'ශ්‍රී ලංකාවේ අදාළ කෘෂිකාර්මික මිල මූලාශ්‍රයක් හමු නොවීය. දේශීය වෙළඳපොළක් හෝ නිල මිල වාර්තාවක් පරීක්ෂා කරන්න.', 'தொடர்புடைய இலங்கை விவசாய விலை ஆதாரம் கிடைக்கவில்லை. உள்ளூர் சந்தை அல்லது அதிகாரப்பூர்வ விலை அறிக்கையைச் சரிபாருங்கள்.')
      : assistantText(language, 'Tavily search fallback is not configured or returned no relevant results.', 'Tavily සෙවුමෙන් අදාළ ප්‍රතිඵල නොලැබුණි.', 'Tavily தேடலில் தொடர்புடைய முடிவுகள் கிடைக்கவில்லை.');
    return answer(`${unavailable} ${noResults}`);
  } catch {
    return answer(`${unavailable} ${assistantText(language, 'Tavily search fallback is currently unavailable.', 'Tavily සෙවුම දැනට ලබාගත නොහැකිය.', 'Tavily தேடல் தற்போது கிடைக்கவில்லை.')}`);
  }
}

export async function answerAssistant(database: Db, cropDatabase: Db, providers: AssistantProviders, input: AssistantInput): Promise<AssistantAnswer> {
  return (await routeAssistant(database, cropDatabase, providers, input)).reply;
}

async function routeAssistant(database: Db, cropDatabase: Db, providers: AssistantProviders, input: AssistantInput) {
  const routes = input.intent ? [{ ...input, intent: input.intent }] : await classifyAssistantQuestion(cropDatabase, input, providers.llm);
  const replies = await Promise.all(routes.map(route => answerAssistantTopic(database, cropDatabase, providers, { ...input, ...route }, !input.intent)));
  const sources = [...new Map(replies.flatMap(reply => reply.sources).map(source => [JSON.stringify(source), source])).values()];
  const evidence = replies.map(reply => reply.answer).join('\n\n');
  let message = evidence;
  if (providers.llm && evidence.length <= 6000 && replies.every((reply, index) => reply.sources.length || routes[index].intent === 'APP_HELP')) {
    try {
      const rewrite = await providers.llm.writeAnswer(input.question, input.language ?? 'en', evidence);
      if (validAssistantRewrite(rewrite, evidence)) message = rewrite.trim();
    } catch { /* Keep the original sourced reply. */ }
  }
  return {
    intent: routes[0].intent,
    reply: answer(message, sources, replies.some(reply => reply.usedSearchFallback)),
  };
}

async function answerAssistantTopic(database: Db, cropDatabase: Db, providers: AssistantProviders, input: AssistantInput & { cropName?: string }, automatic: boolean): Promise<AssistantAnswer> {
  const language = input.language ?? 'en';
  const text = (en: string, si: string, ta: string) => assistantText(language, en, si, ta);
  if (input.intent === 'GENERAL') return answer(text(
    'Ask about growing a crop, market prices, weather in a town, leaf symptoms, or using the AgroTech app.',
    'බෝග වගාව, වෙළඳපොළ මිල, නගරයක කාලගුණය, පත්‍ර රෝග ලක්ෂණ හෝ AgroTech යෙදුම ගැන අසන්න.',
    'பயிர் சாகுபடி, சந்தை விலை, ஊரின் வானிலை, இலை அறிகுறிகள் அல்லது AgroTech செயலி பற்றிக் கேளுங்கள்.',
  ));
  if (input.intent === 'APP_HELP') return answer(text(
    'Use Home to explore crops, Market to view listings, Scan to check a leaf, Community to ask farmers, and Assistant for sourced guidance.',
    'බෝග ගැන දැනගැනීමට මුල් පිටුවත්, දැන්වීම් බැලීමට වෙළඳපොළත්, පත්‍රයක් පරීක්ෂා කිරීමට පරීක්ෂාවත් භාවිත කරන්න. ගොවීන්ගෙන් විමසීමට ප්‍රජාවටත්, මූලාශ්‍ර සහිත උපදෙස් සඳහා සහායකයා වෙතත් යන්න.',
    'பயிர்களை அறிய முகப்பையும், விற்பனை அறிவிப்புகளைக் காண சந்தையையும், இலையைச் சோதிக்க பரிசோதனையையும் பயன்படுத்துங்கள். விவசாயிகளிடம் கேட்க சமூகத்துக்கும், ஆதாரங்களுடன் வழிகாட்டுதல் பெற உதவியாளரிடமும் செல்லுங்கள்.',
  ));

  if (input.intent === 'WEATHER') {
    const suppliedLocation = input.location?.trim() || weatherLocationFromQuestion(input.question);
    const location = suppliedLocation ? canonicalWeatherLocation(suppliedLocation) : null;
    if (!location || location.length > 120) {
      if (!automatic) throw invalid('Enter a town or district, or include it in your weather question.');
      return answer(text('Which town or district would you like the forecast for?', 'කුමන නගරයේ හෝ දිස්ත්‍රික්කයේ කාලගුණ අනාවැකිය අවශ්‍යද?', 'எந்த ஊருக்கு அல்லது மாவட்டத்திற்கு வானிலை முன்னறிவிப்பு வேண்டும்?'));
    }
    try {
      const result = await providers.weather.forecast(location, language);
      if (result) return { ...result, usedSearchFallback: false };
    } catch { /* Fallback below. */ }
    return searchFallback(providers, `weather forecast ${location} Sri Lanka`, text('The weather provider did not return a forecast.', 'කාලගුණ අනාවැකියක් ලැබුණේ නැත.', 'வானிலை முன்னறிவிப்பு கிடைக்கவில்லை.'), language);
  }

  if (input.intent === 'DISEASE') {
    const diagnosis = input.diagnosis;
    if (!diagnosis) {
      if (!automatic) throw invalid('Run the on-device leaf scan first.');
      return searchFallback(providers, `Sri Lanka agriculture crop disease symptoms: ${input.question}`, text(
        'An on-device leaf scan can help narrow down the cause.',
        'හේතුව හඳුනා ගැනීමට උපාංගයේ පත්‍ර පරීක්ෂාව උපකාරී වේ.',
        'காரணத்தைக் கண்டறிய சாதனத்தில் இலைப் பரிசோதனை உதவும்.',
      ), language);
    }
    if (diagnosis.modelBundleId !== modelBundleId) throw invalid('The diagnosis model bundle is not supported.', 'UNSUPPORTED_MODEL');
    for (const score of [diagnosis.cropConfidence, diagnosis.jointConfidence, diagnosis.diseaseConfidence].filter(value => value != null)) {
      if (typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 1) throw invalid('Diagnosis scores are invalid.');
    }
    if (diagnosis.status === 'NON_PLANT') return answer(text(
      'The on-device model did not identify a supported plant. Take another clear leaf photo in good light. No image was uploaded.',
      'සහාය දක්වන පැළෑටියක් හඳුනාගත නොහැකි විය. හොඳ ආලෝකයකදී පත්‍රයේ පැහැදිලි ඡායාරූපයක් නැවත ගන්න. ඡායාරූපය උඩුගත කර නැත.',
      'ஆதரிக்கப்படும் தாவரம் எதுவும் கண்டறியப்படவில்லை. நல்ல வெளிச்சத்தில் தெளிவான இலைப் படத்தை மீண்டும் எடுங்கள். படம் பதிவேற்றப்படவில்லை.',
    ));
    if (!diagnosis.crop || !diagnosis.disease || !validDiagnosis(diagnosis.crop, diagnosis.disease)) throw invalid('Diagnosis labels do not match the supported model bundle.', 'UNSUPPORTED_MODEL');
    const prediction = `${clean(diagnosis.crop)} / ${clean(diagnosis.disease)}`;
    const confidence = (diagnosis.jointConfidence * 100).toFixed(1);
    const confidenceText = text(
      `The on-device model predicted ${prediction} with ${confidence}% joint model confidence. This is not a confirmed diagnosis.`,
      `උපාංගයේ ආකෘතියේ පුරෝකථනය ${prediction} ය. ඒකාබද්ධ විශ්වාස අගය ${confidence}% කි. මෙය තහවුරු කළ රෝග නිර්ණයක් නොවේ.`,
      `சாதன மாதிரியின் கணிப்பு ${prediction}. கூட்டு நம்பிக்கை ${confidence}%. இது உறுதிப்படுத்தப்பட்ட நோயறிதல் அல்ல.`,
    );
    if (diagnosis.jointConfidence < 0.5) return answer(`${confidenceText} ${text('The result is uncertain. Retake the photo or ask an agricultural expert before choosing treatment.', 'ප්‍රතිඵලය අවිනිශ්චිතයි. ප්‍රතිකාරයක් තෝරාගැනීමට පෙර යළි ඡායාරූපයක් ගන්න හෝ කෘෂිකාර්මික විශේෂඥයෙකුගෙන් විමසන්න.', 'முடிவு உறுதியற்றது. சிகிச்சையைத் தேர்ந்தெடுக்கும் முன் மீண்டும் படமெடுங்கள் அல்லது வேளாண் நிபுணரிடம் கேளுங்கள்.')}`);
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
      const details = [typeof guide.symptoms === 'string' ? `${text('Symptoms', 'රෝග ලක්ෂණ', 'அறிகுறிகள்')}: ${guide.symptoms}` : null, typeof guide.management === 'string' ? `${text('Reviewed management', 'සමාලෝචිත කළමනාකරණය', 'மதிப்பாய்வு செய்யப்பட்ட மேலாண்மை')}: ${guide.management}` : null].filter(Boolean).join('\n');
      return answer(`${confidenceText}\n${details}`.slice(0, 2500), [{ title: String(guide.source.title), url: typeof guide.source.url === 'string' ? guide.source.url : null, observedAt: iso(guide.reviewedAt) }]);
    }
    return searchFallback(providers, `${clean(diagnosis.crop)} ${clean(diagnosis.disease)} disease management Sri Lanka agriculture`, `${confidenceText} ${text('No reviewed disease guide is stored for this result.', 'මෙම ප්‍රතිඵලයට සමාලෝචිත රෝග මාර්ගෝපදේශයක් නොමැත.', 'இந்த முடிவுக்கு மதிப்பாய்வு செய்யப்பட்ட நோய் வழிகாட்டி இல்லை.')}`, language);
  }

  if (!input.cropId && !input.cropName) {
    if (!automatic) throw invalid('Select a crop first.');
    return answer(text('Which crop are you asking about? Include its name in your question.', 'ඔබ අසන්නේ කුමන බෝගය ගැනද? ප්‍රශ්නයට එහි නම එක් කරන්න.', 'எந்தப் பயிரைப் பற்றிக் கேட்கிறீர்கள்? அதன் பெயரைக் கேள்வியில் சேர்க்கவும்.'));
  }
  const crop = input.cropId ? await cropRecord(cropDatabase, input.cropId) : null;
  if (input.cropId && !crop) throw invalid('The selected crop was not found.', 'NOT_FOUND');
  const cropName = typeof crop?.name === 'string' ? crop.name : typeof crop?.cropKey === 'string' ? crop.cropKey : input.cropName ?? 'crop';

  if (input.intent === 'CROP_GUIDE') {
    const guide = crop ? await database.collection('cropGuides').findOne({ cropId: crop._id, reviewedAt: { $exists: true, $ne: null }, 'source.title': { $type: 'string' } }) : null;
    if (guide && typeof guide.guidance === 'string' && guide.guidance.trim()) {
      return answer(guide.guidance.slice(0, 2000), [{ title: String(guide.source.title), url: typeof guide.source.url === 'string' ? guide.source.url : null, observedAt: iso(guide.reviewedAt) }]);
    }
    return searchFallback(providers, `${cropName} cultivation guide Sri Lanka Department of Agriculture`, text(`No reviewed crop guide is stored for ${cropName}.`, `${cropName} සඳහා සමාලෝචිත වගා මාර්ගෝපදේශයක් නොමැත.`, `${cropName} பயிருக்கு மதிப்பாய்வு செய்யப்பட்ட சாகுபடி வழிகாட்டி இல்லை.`), language);
  }

  if (input.intent === 'MARKET_PRICE') {
    const [price] = crop ? await database.collection('marketPrices').find({ cropId: crop._id, average: { $type: 'number' }, observationDate: { $exists: true, $ne: null }, sourceId: { $exists: true, $ne: null } }).sort({ observationDate: -1 }).limit(1).toArray() : [];
    if (price && Number.isFinite(price.average) && typeof price.marketId === 'string' && typeof price.unit === 'string' && typeof price.currency === 'string') {
      const date = iso(price.observationDate);
      const amount = `${price.marketId}: ${price.currency} ${price.average}`;
      const grade = price.grade ? ` (${String(price.grade)})` : '';
      const day = date?.slice(0, 10);
      return answer(text(
        `${amount} per ${price.unit}${grade}. Observed ${day}; this is not a live quote.`,
        `${amount} / ${price.unit}${grade}. නිරීක්ෂණ දිනය ${day}. මෙම මිල සජීවීව යාවත්කාලීන නොවේ.`,
        `${amount} / ${price.unit}${grade}. பதிவு தேதி ${day}. இது நேரடி விலை அல்ல.`,
      ), [{ title: String(price.sourceId), observedAt: date }]);
    }
    const produce = searchTerm(cropName);
    const units = /^coconuts?$/i.test(produce) ? 'LKR per nut or the source’s quoted unit' : 'LKR per kg';
    const query = `Agriculture context only: latest official Sri Lanka wholesale or farm-gate market price for the agricultural crop "${produce}", in ${units}. Prefer HARTI or government produce-market bulletins. Exclude Apple electronics, iPhone, smartphones, computers, and consumer devices.`;
    return searchFallback(providers, query, text(`No sourced market price is stored for ${cropName}.`, `${cropName} සඳහා මූලාශ්‍ර සහිත වෙළඳපොළ මිලක් නොමැත.`, `${cropName} பயிருக்கு ஆதாரத்துடன் சந்தை விலை கிடைக்கவில்லை.`), language, 'AGRICULTURE_MARKET');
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
  const signature = JSON.stringify({ question, intent: input.intent, cropId: input.cropId || null, location: input.location || null, diagnosis: input.diagnosis || null, ...(input.language && input.language !== 'en' ? { language: input.language } : {}) });
  const existing = await collection.findOne({ _id: id as unknown as ObjectId, userId });
  if (existing) {
    if (existing.signature !== signature) throw invalid('Request ID already used for a different message.', 'CONFLICT');
    return mapAssistantMessage(existing);
  }
  const { reply, intent } = await routeAssistant(database, cropDatabase, providers, { ...input, question });
  const row = { _id: id as unknown as ObjectId, userId, signature, question, intent, cropId: input.cropId || null, location: input.location || null, diagnosis: input.diagnosis || null, ...reply, createdAt: new Date() };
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
