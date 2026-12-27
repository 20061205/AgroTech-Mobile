import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { graphql } from 'graphql';
import { ObjectId, type Db } from 'mongodb';
import type { AssistantProviders } from '../src/assistant-providers.js';
import { TavilySearchProvider } from '../src/assistant-providers.js';
import { GeminiAssistantLlm } from '../src/assistant-llm.js';
import { answerAssistant, clearAssistantHistory, deleteAssistantMessage, sendAssistantMessage } from '../src/assistant.js';
import { modelBundleId } from '../src/plant-model-contract.js';
import { createAppSchema } from '../src/schema.js';

const cropObjectId = new ObjectId();
const cropId = cropObjectId.toHexString();
const crop = { _id: cropObjectId, name: 'Rice', cropKey: 'rice' };
const input = { intent: 'CROP_GUIDE' as const, question: 'How do I grow rice?', cropId, clientMutationId: 'request-123' };

const providers = (options: {
  forecast?: AssistantProviders['weather']['forecast'];
  search?: AssistantProviders['search']['search'];
} = {}): AssistantProviders => ({
  weather: { forecast: options.forecast || (async () => null) },
  search: { search: options.search || (async () => null) },
});

const cropDb = { collection: () => ({ findOne: async () => crop }) } as unknown as Db;

test('Gemini extracts and rewrites while the server independently calls weather', async () => {
  let modelCalls = 0;
  const source = { title: 'Weather bulletin' };
  const llm = new GeminiAssistantLlm('test-key', 'test-model', async (_, options) => {
    const request = JSON.parse(String(options?.body));
    assert.equal(request.tools, undefined);
    modelCalls++;
    const value = modelCalls === 1
      ? [{ intent: 'WEATHER', location: 'Balangoda' }]
      : 'In Balangoda, there is a 30% chance of rain.';
    if (modelCalls === 2) assert.match(request.contents[0].parts[0].text, /Precipitation probability 30%/);
    return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(value) }] } }] });
  });
  const result = await answerAssistant({} as Db, {} as Db, { ...providers({
    forecast: async place => {
      assert.equal(place, 'Balangoda');
      return { answer: 'Balangoda. Precipitation probability 30%.', sources: [source] };
    },
  }), llm }, { question: 'වහිනවද බලංගොඩට?', clientMutationId: 'request-llm-weather' });
  assert.equal(modelCalls, 2);
  assert.equal(result.answer, 'In Balangoda, there is a 30% chance of rain.');
  assert.deepEqual(result.sources, [source]);
});

test('invalid model classification routes by rules and an altered forecast is discarded', async () => {
  const result = await answerAssistant({} as Db, {} as Db, { ...providers({
    forecast: async place => {
      assert.equal(place, 'Balangoda');
      return { answer: 'Rain probability 30%.', sources: [{ title: 'Weather bulletin' }] };
    },
  }), llm: {
    classify: async () => [{ intent: 'WEATHER', tool: 'arbitrary' }],
    writeAnswer: async () => 'Rain probability 90%.',
  } }, { question: 'rainfall to balngoda', clientMutationId: 'request-llm-fallback' });
  assert.equal(result.answer, 'Rain probability 30%.');
});

test('automatic routing combines crop guide, market and weather in one answer', async () => {
  const catalog = { collection: () => ({
    find: () => ({ toArray: async () => [crop] }),
    findOne: async () => crop,
  }) } as unknown as Db;
  const db = { collection: () => ({ findOne: async () => null, find: () => ({
    sort: () => ({ limit: () => ({ toArray: async () => [] }) }),
  }) }) } as unknown as Db;
  const result = await answerAssistant(db, catalog, providers({
    forecast: async location => {
      assert.equal(location, 'Colombo');
      return { answer: 'Colombo forecast', sources: [] };
    },
    search: async (_, context) => ({ answer: context === 'AGRICULTURE_MARKET' ? 'Rice price' : 'Rice guide', sources: [] }),
  }), { question: 'How do I grow paddy, what is the price, and will it rain in Colombo tomorrow?', clientMutationId: 'request-automatic' });
  assert.match(result.answer, /Rice guide/);
  assert.match(result.answer, /Rice price/);
  assert.match(result.answer, /Colombo forecast/);
  assert.equal(result.usedSearchFallback, true);
});

test('automatic routing asks for a location when the weather question omits it', async () => {
  const result = await answerAssistant({} as Db, {} as Db, providers(), {
    question: 'Will it rain tomorrow?', clientMutationId: 'request-location',
  });
  assert.match(result.answer, /Which town or district/);
});

test('misspelled coconut price question uses market search when the catalog has no coconut', async () => {
  const catalog = { collection: () => ({ find: () => ({ toArray: async () => [crop] }) }) } as unknown as Db;
  const result = await answerAssistant({} as Db, catalog, providers({
    search: async (query, context) => {
      assert.match(query, /"Coconut".*LKR per nut/);
      assert.equal(context, 'AGRICULTURE_MARKET');
      return { answer: 'Sourced coconut prices', sources: [] };
    },
  }), { question: 'What is the cocunut price in sri lanka', clientMutationId: 'request-coconut' });
  assert.equal(result.answer, 'Sourced coconut prices');
  assert.equal(result.usedSearchFallback, true);
});

test('misspelled coconut price question prefers a catalog price when available', async () => {
  const coconut = { _id: new ObjectId(), name: 'Coconut', cropKey: 'coconut' };
  const catalog = { collection: () => ({ find: () => ({ toArray: async () => [coconut] }), findOne: async () => coconut }) } as unknown as Db;
  const db = { collection: () => ({ find: (filter: { cropId: ObjectId }) => {
    assert.deepEqual(filter.cropId, coconut._id);
    return { sort: () => ({ limit: () => ({ toArray: async () => [
      { average: 100, marketId: 'Test market', unit: 'nut', currency: 'LKR', observationDate: '2025-01-01', sourceId: 'Test bulletin' },
    ] }) }) };
  } }) } as unknown as Db;
  const result = await answerAssistant(db, catalog, providers(), {
    question: 'What is the cocunut price in sri lanka', clientMutationId: 'request-coconut-stored',
  });
  assert.match(result.answer, /LKR 100 per nut/);
  assert.equal(result.usedSearchFallback, false);
});

test('rainfall phrased with “to” resolves the misspelled town before forecasting', async () => {
  const result = await answerAssistant({} as Db, {} as Db, providers({
    forecast: async location => {
      assert.equal(location, 'Balangoda');
      return { answer: 'Balangoda forecast', sources: [] };
    },
  }), { question: 'What is the today rainfall to balngoda', clientMutationId: 'request-balangoda' });
  assert.equal(result.answer, 'Balangoda forecast');
});

test('assistant help follows the selected language and defaults to English', async () => {
  const help = { ...input, intent: 'APP_HELP' as const };
  const db = {} as Db;
  assert.match((await answerAssistant(db, cropDb, providers(), help)).answer, /Use Home/);
  assert.match((await answerAssistant(db, cropDb, providers(), { ...help, language: 'si' })).answer, /මුල් පිටුව/);
  assert.match((await answerAssistant(db, cropDb, providers(), { ...help, language: 'ta' })).answer, /பயிர்களை அறிய/);
});

test('assistant passes the selected language to providers', async () => {
  const localized = providers({
    forecast: async (_, language) => {
      assert.equal(language, 'ta');
      return null;
    },
    search: async (_, context, language) => {
      assert.equal(context, 'GENERAL');
      assert.equal(language, 'ta');
      return null;
    },
  });
  const result = await answerAssistant({} as Db, cropDb, localized, {
    ...input, intent: 'WEATHER', location: 'Colombo', language: 'ta',
  });
  assert.match(result.answer, /வானிலை முன்னறிவிப்பு கிடைக்கவில்லை/);
});

test('crop guide comes from MongoDB with reviewed source metadata', async () => {
  let filter: Record<string, unknown> | undefined;
  const db = { collection: () => ({ findOne: async (query: Record<string, unknown>) => {
    filter = query;
    return { guidance: 'Reviewed rice guidance', source: { title: 'Extension office', url: 'https://example.test/guide' }, reviewedAt: new Date('2025-01-01') };
  } }) } as unknown as Db;
  const result = await answerAssistant(db, cropDb, providers(), input);
  assert.equal(result.answer, 'Reviewed rice guidance');
  assert.equal(result.sources[0].title, 'Extension office');
  assert.equal(result.usedSearchFallback, false);
  assert.deepEqual(filter?.cropId, cropObjectId);
  assert.ok(filter?.reviewedAt);
});

test('missing internal guide uses clearly labelled Tavily fallback', async () => {
  const db = { collection: () => ({ findOne: async () => null }) } as unknown as Db;
  const result = await answerAssistant(db, cropDb, providers({ search: async query => ({
    answer: `External results for ${query}`,
    sources: [{ title: 'Tavily result', url: 'https://example.test/result' }],
  }) }), input);
  assert.equal(result.usedSearchFallback, true);
  assert.match(result.answer, /External results/);
  assert.equal(result.sources[0].title, 'Tavily result');
});

test('Tavily provider returns bounded safe sources and publication dates', async () => {
  const provider = new TavilySearchProvider('tvly-test', {
    search: async () => ({
      query: 'rice disease', responseTime: 0.1, images: [], requestId: 'request-id',
      results: [
        { title: 'Sri Lanka wholesale Apple market prices', url: 'https://harti.gov.lk/apple-prices', content: '**HARTI** reports the Apple wholesale price as LKR 450 per kg. Additional bulletin details.', score: 0.9, publishedDate: '2026-10-20T00:00:00Z', id: 'one' },
        { title: 'Unsafe link', url: 'javascript:alert(1)', content: 'Never expose this link', score: 0.8, publishedDate: '', id: 'two' },
        { title: 'Apple iPhone prices', url: 'https://example.test/iphone', content: 'Smartphone and consumer electronics price list', score: 0.7, publishedDate: '', id: 'three' },
        { title: 'Effective farming techniques for apple cultivation', url: 'https://example.in/apples', content: 'Kashmiri orchards may return Rs 150-200 per kg in India.', score: 0.6, publishedDate: '', id: 'four' },
        { title: 'Department of Agriculture', url: 'https://example.au/department', content: 'Headquarters and LinkedIn company information.', score: 0.5, publishedDate: '', id: 'five' },
      ],
    }),
  });
  const result = await provider.search('Apple price Sri Lanka', 'AGRICULTURE_MARKET');
  assert.match(result?.answer || '', /Sri Lankan agricultural market sources/);
  assert.doesNotMatch(result?.answer || '', /\*\*|iPhone|Kashmiri|LinkedIn/);
  assert.equal(result?.sources.length, 1);
  assert.equal(result?.sources[0].url, 'https://harti.gov.lk/apple-prices');
  assert.equal(result?.sources[0].observedAt, '2026-10-20T00:00:00.000Z');
});

test('weather uses an explicit location or extracts it from the question', async () => {
  const weather = providers({ forecast: async location => ({
    answer: `Forecast for ${location}`,
    sources: [{ title: 'OpenWeather' }],
  }) });
  const result = await answerAssistant({} as Db, cropDb, weather, { ...input, intent: 'WEATHER', cropId: null, location: 'Matale' });
  assert.equal(result.answer, 'Forecast for Matale');
  const extracted = await answerAssistant({} as Db, cropDb, weather, { ...input, intent: 'WEATHER', question: 'What is the weather of rathnapura?', cropId: null, location: '' });
  assert.equal(extracted.answer, 'Forecast for Ratnapura');
  const dated = await answerAssistant({} as Db, cropDb, weather, { ...input, intent: 'WEATHER', question: 'Weather in Colombo tomorrow', cropId: null, location: null });
  assert.equal(dated.answer, 'Forecast for Colombo');
  await assert.rejects(answerAssistant({} as Db, cropDb, weather, { ...input, intent: 'WEATHER', question: 'Will it rain?', cropId: null, location: '' }), /include it in your weather question/);
});

test('market price uses latest sourced MongoDB observation', async () => {
  const row = { average: 220, marketId: 'Dambulla', unit: 'kg', currency: 'LKR', sourceId: 'HARTI bulletin', observationDate: new Date('2026-11-28') };
  const db = { collection: () => ({ find: () => ({ sort: () => ({ limit: () => ({ toArray: async () => [row] }) }) }) }) } as unknown as Db;
  const result = await answerAssistant(db, cropDb, providers(), { ...input, intent: 'MARKET_PRICE' });
  assert.match(result.answer, /LKR 220 per kg/);
  assert.match(result.answer, /not a live quote/);
  assert.equal(result.sources[0].title, 'HARTI bulletin');
});

test('market fallback disambiguates Apple as agricultural produce', async () => {
  const appleId = new ObjectId();
  const appleDb = { collection: () => ({ findOne: async () => ({ _id: appleId, name: 'Apple', cropKey: 'apple' }) }) } as unknown as Db;
  const noPrices = { collection: () => ({ find: () => ({ sort: () => ({ limit: () => ({ toArray: async () => [] }) }) }) }) } as unknown as Db;
  let searchQuery = '';
  const result = await answerAssistant(noPrices, appleDb, providers({ search: async query => {
    searchQuery = query;
    return { answer: 'Agricultural Apple prices', sources: [{ title: 'Produce bulletin' }] };
  } }), { ...input, intent: 'MARKET_PRICE', cropId: appleId.toHexString(), question: 'What is the Apple price?' });
  assert.match(searchQuery, /Agriculture context only/i);
  assert.match(searchQuery, /agricultural crop "Apple"/);
  assert.match(searchQuery, /LKR per kg/);
  assert.match(searchQuery, /Exclude Apple electronics, iPhone, smartphones/);
  assert.equal(result.answer, 'Agricultural Apple prices');
  assert.equal(result.usedSearchFallback, true);
});

test('disease result validates the model and retrieves only its crop guide', async () => {
  let guideFilter: Record<string, unknown> | undefined;
  const db = { collection: () => ({ findOne: async (query: Record<string, unknown>) => {
    guideFilter = query;
    return { symptoms: 'Leaf lesions', management: 'Use reviewed field guidance.', source: { title: 'Plant clinic' }, reviewedAt: new Date('2026-01-02') };
  } }) } as unknown as Db;
  const diagnosis = { status: 'CLASSIFIED' as const, crop: 'Rice', disease: 'Rice Blast', cropConfidence: 0.9, diseaseConfidence: 0.8, jointConfidence: 0.72, modelBundleId };
  const result = await answerAssistant(db, cropDb, providers(), { ...input, intent: 'DISEASE', diagnosis });
  assert.match(result.answer, /not a confirmed diagnosis/);
  assert.match(result.answer, /Reviewed management/);
  assert.deepEqual(guideFilter?.cropId, cropObjectId);
  assert.equal(guideFilter?.diseaseKey, 'Rice Blast');
  await assert.rejects(answerAssistant(db, cropDb, providers(), { ...input, intent: 'DISEASE', diagnosis: { ...diagnosis, modelBundleId: 'wrong' } }), /not supported/);
});

test('assistant history and send require authentication', async () => {
  const schema = createAppSchema({} as Db, 'a'.repeat(32));
  const history = await graphql({ schema, source: '{ assistantHistory { id } }', contextValue: { userId: null } });
  assert.equal(history.errors?.[0].extensions.code, 'UNAUTHENTICATED');
  const mutation = await graphql({ schema, source: 'mutation { sendAssistantMessage(input: {intent: APP_HELP, question: "Help", clientMutationId: "request-123"}) { id } }', contextValue: { userId: null } });
  assert.equal(mutation.errors?.[0].extensions.code, 'UNAUTHENTICATED');
  const deletion = await graphql({ schema, source: `mutation { deleteAssistantMessage(id: "${'a'.repeat(64)}") }`, contextValue: { userId: null } });
  assert.equal(deletion.errors?.[0].extensions.code, 'UNAUTHENTICATED');
});

test('message deletion and history clearing are scoped to the signed-in owner', async () => {
  const owner = new ObjectId();
  const stranger = new ObjectId();
  const messageId = 'a'.repeat(64);
  const db = { collection: () => ({
    deleteOne: async (filter: { _id: string; userId: ObjectId }) => ({ deletedCount: filter._id === messageId && filter.userId.equals(owner) ? 1 : 0 }),
    deleteMany: async (filter: { userId: ObjectId }) => ({ deletedCount: filter.userId.equals(owner) ? 3 : 0 }),
  }) } as unknown as Db;
  assert.equal(await deleteAssistantMessage(db, owner, messageId), true);
  assert.equal(await deleteAssistantMessage(db, stranger, messageId), false);
  assert.equal(await clearAssistantHistory(db, owner), 3);
  assert.equal(await clearAssistantHistory(db, stranger), 0);
  await assert.rejects(deleteAssistantMessage(db, owner, 'invalid'), /Invalid assistant message ID/);
});

test('retries return saved response and reject changed input', async () => {
  const rows = new Map<string, Record<string, unknown>>();
  const messages = {
    countDocuments: async () => 0,
    findOne: async (query: { _id: string; userId: ObjectId }) => {
      const row = rows.get(String(query._id));
      return row && String(row.userId) === String(query.userId) ? row : null;
    },
    updateOne: async (query: { _id: string }, update: { $setOnInsert: Record<string, unknown> }) => {
      if (!rows.has(String(query._id))) rows.set(String(query._id), update.$setOnInsert);
    },
  };
  const db = { collection: () => messages } as unknown as Db;
  const userId = new ObjectId();
  const request = { ...input, intent: 'APP_HELP' as const, cropId: null };
  const first = await sendAssistantMessage(db, cropDb, providers(), userId, request);
  const retry = await sendAssistantMessage(db, cropDb, providers(), userId, request);
  assert.equal(first.id, retry.id);
  assert.equal(rows.size, 1);
  await assert.rejects(sendAssistantMessage(db, cropDb, providers(), userId, { ...request, question: 'Different question' }), /already used/);
});
