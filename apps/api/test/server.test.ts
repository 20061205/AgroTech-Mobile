import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { getIntrospectionQuery } from 'graphql';
import type { Db } from 'mongodb';
import { configureDnsServers, getClientIp } from '../src/security.js';
import { createYogaApp } from '../src/server.js';

const secret = 'a'.repeat(32);

function fakeDb(): Db {
  const emptyCursor = { sort: () => emptyCursor, skip: () => emptyCursor, limit: () => emptyCursor, toArray: async () => [] };
  const collection = () => ({
    find: () => emptyCursor,
    findOne: async () => null,
    aggregate: () => emptyCursor,
    countDocuments: async () => 0,
  });
  return { collection } as unknown as Db;
}

const serverContext = (remoteAddress = '127.0.0.1') => ({
  req: { socket: { remoteAddress } } as never,
});

async function postGraphql(
  yoga: ReturnType<typeof createYogaApp>,
  query: string,
  headers: Record<string, string> = {},
  remoteAddress = '127.0.0.1',
) {
  const response = await yoga.fetch(
    'http://localhost/graphql',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify({ query }),
    },
    serverContext(remoteAddress),
  );
  return {
    response,
    json: (await response.json()) as {
      data?: Record<string, unknown>;
      errors?: { message: string; extensions?: { code?: string } }[];
    },
  };
}

test('health returns 200 and readiness masks database errors', async () => {
  const readyApp = createYogaApp({ database: fakeDb(), jwtSecret: secret, checkReadiness: async () => true });
  assert.equal((await readyApp.fetch('http://localhost/health')).status, 200);
  assert.equal((await readyApp.fetch('http://localhost/ready')).status, 200);

  const failingApp = createYogaApp({
    database: fakeDb(),
    jwtSecret: secret,
    checkReadiness: async () => {
      throw new Error('mongodb+srv://internal-secret-host failed');
    },
  });
  const res = await failingApp.fetch('http://localhost/ready');
  const text = await res.text();
  assert.equal(res.status, 503);
  assert.ok(!text.includes('internal-secret-host'));
});

test('production disables GraphiQL, enforces CORS allowlist, and masks unexpected errors', async () => {
  const brokenDb = {
    collection: () => ({
      find: () => {
        throw new Error('internal-mongo-stack-trace');
      },
    }),
  } as unknown as Db;

  const yoga = createYogaApp({
    database: brokenDb,
    jwtSecret: secret,
    isProduction: true,
    corsOrigin: 'https://app.agrotech.lk',
  });

  const htmlRes = await yoga.fetch('http://localhost/graphql', { headers: { accept: 'text/html' } }, serverContext());
  assert.notEqual(htmlRes.status, 200);

  const allowedCors = await yoga.fetch(
    'http://localhost/graphql',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://app.agrotech.lk' },
      body: JSON.stringify({ query: '{ __typename }' }),
    },
    serverContext(),
  );
  assert.equal(allowedCors.headers.get('access-control-allow-origin'), 'https://app.agrotech.lk');

  const deniedCors = await yoga.fetch(
    'http://localhost/graphql',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://evil.example' },
      body: JSON.stringify({ query: '{ __typename }' }),
    },
    serverContext(),
  );
  assert.equal(deniedCors.headers.get('access-control-allow-origin'), null);

  // Unexpected resolver errors are masked in production...
  const internalErr = await postGraphql(yoga, '{ products { id } }');
  assert.equal(internalErr.json.errors?.[0]?.message, 'Unexpected error.');

  // ...while explicit GraphQLErrors keep their safe client-facing codes.
  const authErr = await postGraphql(yoga, '{ myOrders { id } }');
  assert.equal(authErr.json.errors?.[0]?.extensions?.code, 'UNAUTHENTICATED');
});

test('rejects oversized bodies and overly deep queries while allowing introspection', async () => {
  const limitedBodyApp = createYogaApp({
    database: fakeDb(),
    jwtSecret: secret,
    maxRequestBodySize: 256,
    maxQueryDepth: 12,
  });

  const big = await limitedBodyApp.fetch(
    'http://localhost/graphql',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query: '{ __typename }', variables: { pad: 'x'.repeat(500) } }),
    },
    serverContext(),
  );
  assert.equal(big.status, 413);

  const okDepth = await postGraphql(limitedBodyApp, '{ products { approximateLocation { lat lng } } }');
  assert.equal(okDepth.json.errors, undefined);

  const shallowApp = createYogaApp({ database: fakeDb(), jwtSecret: secret, maxQueryDepth: 3 });
  const tooDeep = await postGraphql(shallowApp, '{ myOrders { listing { location { lat } } } }');
  assert.equal(tooDeep.json.errors?.[0]?.extensions?.code, 'QUERY_TOO_DEEP');

  const fragmentDeep = await postGraphql(
    shallowApp,
    'query { ...RootFrag } fragment RootFrag on Query { myOrders { listing { location { lat } } } }',
  );
  assert.equal(fragmentDeep.json.errors?.[0]?.extensions?.code, 'QUERY_TOO_DEEP');

  const defaultApp = createYogaApp({ database: fakeDb(), jwtSecret: secret });
  const introspect = await postGraphql(defaultApp, getIntrospectionQuery());
  assert.equal(introspect.json.errors, undefined);
});

test('rate limits general requests and aliased auth mutations', async () => {
  const generalLimitedApp = createYogaApp({
    database: fakeDb(),
    jwtSecret: secret,
    rateLimits: { windowMs: 60_000, generalMax: 3, authMax: 2 },
  });

  const r1 = await postGraphql(generalLimitedApp, '{ __typename }');
  const r2 = await postGraphql(generalLimitedApp, '{ __typename }');
  const r3 = await postGraphql(generalLimitedApp, '{ __typename }');
  const r4 = await postGraphql(generalLimitedApp, '{ __typename }');
  assert.equal(r1.response.status, 200);
  assert.equal(r2.response.status, 200);
  assert.equal(r3.response.status, 200);
  assert.equal(r4.response.status, 429);
  assert.equal(r4.json.errors?.[0]?.extensions?.code, 'RATE_LIMITED');
  assert.ok(Number(r4.response.headers.get('retry-after')) >= 1);

  const authLimitedApp = createYogaApp({
    database: fakeDb(),
    jwtSecret: secret,
    rateLimits: { windowMs: 60_000, generalMax: 50, authMax: 2 },
  });

  const aliasedLogin = `mutation {
    a: login(input: { email: "a@b.com", password: "wrong" }) { token }
    b: login(input: { email: "a@b.com", password: "wrong" }) { token }
    c: login(input: { email: "a@b.com", password: "wrong" }) { token }
  }`;
  const res = await postGraphql(authLimitedApp, aliasedLogin);
  assert.equal(res.response.status, 429);
  assert.equal(res.json.errors?.[0]?.extensions?.code, 'RATE_LIMITED');
});

test('getClientIp respects trustProxy and configureDnsServers respects production mode', () => {
  const headers = new Headers({ 'x-forwarded-for': '203.0.113.10, 10.0.0.1' });
  assert.equal(getClientIp(headers, '127.0.0.1', false), '127.0.0.1');
  assert.equal(getClientIp(headers, '127.0.0.1', true), '203.0.113.10');

  const applied: string[][] = [];
  configureDnsServers({ isProduction: true }, servers => {
    applied.push([...servers]);
  });
  assert.equal(applied.length, 0);

  configureDnsServers({ isProduction: false }, servers => {
    applied.push([...servers]);
  });
  assert.deepEqual(applied, [['8.8.8.8', '8.8.4.4']]);

  configureDnsServers({ isProduction: false, dnsServers: 'system' }, servers => {
    applied.push([...servers]);
  });
  assert.equal(applied.length, 1);

  configureDnsServers({ isProduction: true, dnsServers: '1.1.1.1, 8.8.8.8' }, servers => {
    applied.push([...servers]);
  });
  assert.deepEqual(applied[1], ['1.1.1.1', '8.8.8.8']);
});
