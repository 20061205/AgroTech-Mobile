import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { graphql } from 'graphql';
import { ObjectId, type Db } from 'mongodb';
import { answerAssistant, sendAssistantMessage } from '../src/assistant.js';
import { createAppSchema } from '../src/schema.js';

const cropId = new ObjectId().toHexString();
const input = { intent: 'CROP_GUIDE' as const, question: 'How do I grow this crop?', cropId, clientMutationId: 'request-123' };

test('assistant returns reviewed guide and identifies its source', async () => {
  let filter: Record<string, unknown> | undefined;
  const db = { collection: () => ({ findOne: async (query: Record<string, unknown>) => { filter = query; return { guidance: 'Reviewed guidance', source: { title: 'Extension office' }, reviewedAt: new Date('2025-01-01') }; } }) } as unknown as Db;
  const result = await answerAssistant(db, input);
  assert.equal(result.answer, 'Reviewed guidance');
  assert.equal(result.source, 'Extension office');
  assert.ok(filter?.reviewedAt);
});

test('assistant reports absent guide without making up advice', async () => {
  const db = { collection: () => ({ findOne: async () => null }) } as unknown as Db;
  assert.match((await answerAssistant(db, input)).answer, /No reviewed crop guide/);
});

test('assistant requires a valid crop and reports unavailable weather', async () => {
  await assert.rejects(answerAssistant({} as Db, { ...input, cropId: 'bad' }), /Select a crop/);
  assert.match((await answerAssistant({} as Db, { ...input, intent: 'WEATHER' })).answer, /not connected/);
});

test('assistant history and send require authentication', async () => {
  const schema = createAppSchema({} as Db, 'a'.repeat(32));
  const history = await graphql({ schema, source: '{ assistantHistory { id } }', contextValue: { userId: null } });
  assert.equal(history.errors?.[0].extensions.code, 'UNAUTHENTICATED');
  const mutation = await graphql({ schema, source: 'mutation { sendAssistantMessage(input: {intent: APP_HELP, question: "Help", clientMutationId: "request-123"}) { id } }', contextValue: { userId: null } });
  assert.equal(mutation.errors?.[0].extensions.code, 'UNAUTHENTICATED');
});

test('retries return the saved response and reject reuse with different input', async () => {
  const rows = new Map<string, Record<string, unknown>>();
  const db = { collection: () => ({
    findOne: async (query: { _id: string; userId: ObjectId }) => {
      const row = rows.get(query._id);
      return row && String(row.userId) === String(query.userId) ? row : null;
    },
    updateOne: async (query: { _id: string }, update: { $setOnInsert: Record<string, unknown> }) => {
      if (!rows.has(query._id)) rows.set(query._id, update.$setOnInsert);
    },
  }) } as unknown as Db;
  const userId = new ObjectId();
  const request = { ...input, intent: 'APP_HELP' as const, cropId: null };
  const first = await sendAssistantMessage(db, userId, request);
  const retry = await sendAssistantMessage(db, userId, request);
  assert.equal(first.id, retry.id);
  assert.equal(rows.size, 1);
  await assert.rejects(sendAssistantMessage(db, userId, { ...request, question: 'A different question' }), /already used/);
  await sendAssistantMessage(db, new ObjectId(), request);
  assert.equal(rows.size, 2);
});
