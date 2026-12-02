import type { IncomingMessage } from 'node:http';
import { GraphQLError } from 'graphql';
import type { Db } from 'mongodb';
import { createYoga, useReadinessCheck, type Plugin } from 'graphql-yoga';
import jwt from 'jsonwebtoken';
import { createAppSchema } from './schema.js';
import { defaultAssistantProviders, type AssistantProviders } from './assistant-providers.js';
import {
  countRootMutationFields,
  createMaxDepthRule,
  createRateLimiter,
  getClientIp,
  resolveCorsOptions,
} from './security.js';

type NodeServerContext = {
  req?: IncomingMessage;
};

export type ApiServerOptions = {
  database: Db;
  cropDatabase?: Db;
  jwtSecret: string;
  assistantProviders?: AssistantProviders;
  isProduction?: boolean;
  corsOrigin?: string;
  trustProxy?: boolean;
  maxRequestBodySize?: number;
  maxQueryDepth?: number;
  rateLimits?: {
    windowMs?: number;
    generalMax?: number;
    authMax?: number;
    assistantMax?: number;
  };
  checkReadiness?: () => Promise<boolean>;
};

const DEFAULT_BODY_LIMIT_BYTES = 100_000;
const DEFAULT_MAX_QUERY_DEPTH = 15;

function rateLimitResponse(retryAfterSeconds: number, message: string) {
  return new Response(
    JSON.stringify({
      errors: [{ message, extensions: { code: 'RATE_LIMITED' } }],
    }),
    {
      status: 429,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'retry-after': String(retryAfterSeconds),
      },
    },
  );
}

function rateLimitGraphQLError(retryAfterSeconds: number, message: string) {
  return new GraphQLError(message, {
    extensions: {
      code: 'RATE_LIMITED',
      http: {
        status: 429,
        headers: { 'retry-after': String(retryAfterSeconds) },
      },
    },
  });
}

/** Creates the configured GraphQL Yoga server handler with health/readiness probes and security guards. */
export function createYogaApp(options: ApiServerOptions) {
  const {
    database,
    cropDatabase = database,
    jwtSecret,
    assistantProviders = defaultAssistantProviders(),
    isProduction = process.env.NODE_ENV === 'production',
    corsOrigin = process.env.CORS_ORIGIN,
    trustProxy = process.env.TRUST_PROXY === 'true',
    maxRequestBodySize = DEFAULT_BODY_LIMIT_BYTES,
    maxQueryDepth = DEFAULT_MAX_QUERY_DEPTH,
    rateLimits,
    checkReadiness,
  } = options;

  const windowMs = rateLimits?.windowMs ?? 60_000;
  const generalLimiter = createRateLimiter({ windowMs, max: rateLimits?.generalMax ?? 120 });
  const authLimiter = createRateLimiter({ windowMs, max: rateLimits?.authMax ?? 20 });
  const assistantLimiter = createRateLimiter({ windowMs, max: rateLimits?.assistantMax ?? 30 });

  const schema = createAppSchema(database, jwtSecret, cropDatabase, assistantProviders);
  const depthRule = createMaxDepthRule(maxQueryDepth);

  const readinessPlugin = checkReadiness
    ? useReadinessCheck({
        endpoint: '/ready',
        check: async () => {
          try {
            if (await checkReadiness()) return true;
          } catch {
            // Do not expose internal database hostnames or driver errors on /ready.
          }
          return new Response(JSON.stringify({ status: 'unavailable' }), {
            status: 503,
            headers: { 'content-type': 'application/json; charset=utf-8' },
          });
        },
      })
    : null;

  const securityPlugin: Plugin<{}, NodeServerContext> = {
    onRequest({ request, url, serverContext, endResponse }) {
      if (url.pathname !== '/graphql') return;
      const ip = getClientIp(request.headers, serverContext.req?.socket?.remoteAddress, trustProxy);
      const check = generalLimiter.consume(ip);
      if (!check.allowed) {
        endResponse(rateLimitResponse(check.retryAfterSeconds, 'Too many requests. Please try again shortly.'));
      }
    },
    onValidate({ addValidationRule }) {
      addValidationRule(depthRule);
    },
    onExecute({ args }) {
      const mutationCounts = countRootMutationFields(args.document);
      const authCost = (mutationCounts.get('login') ?? 0) + (mutationCounts.get('register') ?? 0);
      const assistantCost = mutationCounts.get('sendAssistantMessage') ?? 0;
      if (authCost === 0 && assistantCost === 0) return;

      const ctx = args.contextValue as { request?: Request; req?: IncomingMessage };
      const headers = ctx.request?.headers ?? new Headers();
      const ip = getClientIp(headers, ctx.req?.socket?.remoteAddress, trustProxy);

      if (authCost > 0) {
        const check = authLimiter.consume(ip, authCost);
        if (!check.allowed) {
          throw rateLimitGraphQLError(check.retryAfterSeconds, 'Too many authentication attempts. Please try again shortly.');
        }
      }
      if (assistantCost > 0) {
        const check = assistantLimiter.consume(ip, assistantCost);
        if (!check.allowed) {
          throw rateLimitGraphQLError(check.retryAfterSeconds, 'Too many assistant requests. Please try again shortly.');
        }
      }
    },
  };

  return createYoga<NodeServerContext, { userId: string | null }>({
    schema,
    graphqlEndpoint: '/graphql',
    healthCheckEndpoint: '/health',
    graphiql: !isProduction,
    landingPage: !isProduction,
    maskedErrors: isProduction,
    maxRequestBodySize,
    cors: resolveCorsOptions({ isProduction, corsOrigin }),
    plugins: [...(readinessPlugin ? [readinessPlugin] : []), securityPlugin],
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
}
