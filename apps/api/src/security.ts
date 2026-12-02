import { setServers } from 'node:dns';
import {
  GraphQLError,
  Kind,
  type ASTVisitor,
  type DocumentNode,
  type FragmentDefinitionNode,
  type SelectionSetNode,
  type ValidationContext,
} from 'graphql';

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

export type RateLimiter = {
  consume: (key: string, cost?: number) => RateLimitResult;
};

type Bucket = { count: number; resetAt: number };

/**
 * Fixed-window rate limiter with bounded key storage so an IP flood cannot exhaust memory.
 */
export function createRateLimiter(options: {
  windowMs: number;
  max: number;
  maxTrackedKeys?: number;
  now?: () => number;
}): RateLimiter {
  const { windowMs, max, maxTrackedKeys = 10_000, now = () => Date.now() } = options;
  const buckets = new Map<string, Bucket>();

  const prune = (currentTime: number) => {
    for (const [k, bucket] of buckets) {
      if (bucket.resetAt <= currentTime) buckets.delete(k);
    }
    while (buckets.size >= maxTrackedKeys) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey === undefined) break;
      buckets.delete(oldestKey);
    }
  };

  return {
    consume(key: string, cost = 1): RateLimitResult {
      const currentTime = now();
      const existing = buckets.get(key);
      if (!existing || existing.resetAt <= currentTime) {
        if (!existing && buckets.size >= maxTrackedKeys) prune(currentTime);
        const resetAt = currentTime + windowMs;
        if (cost > max) {
          return { allowed: false, remaining: 0, retryAfterSeconds: Math.max(1, Math.ceil(windowMs / 1000)) };
        }
        buckets.set(key, { count: cost, resetAt });
        return { allowed: true, remaining: Math.max(0, max - cost), retryAfterSeconds: 0 };
      }

      if (existing.count + cost > max) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - currentTime) / 1000)),
        };
      }

      existing.count += cost;
      return { allowed: true, remaining: Math.max(0, max - existing.count), retryAfterSeconds: 0 };
    },
  };
}

/** Resolves the client IP from the socket, trusting X-Forwarded-For only when behind a configured proxy. */
export function getClientIp(headers: Headers, remoteAddress: string | undefined, trustProxy: boolean): string {
  if (trustProxy) {
    const forwarded = headers.get('x-forwarded-for');
    if (forwarded) {
      const first = forwarded.split(',')[0]?.trim();
      if (first) return first;
    }
  }
  return remoteAddress || 'unknown';
}

export function resolveCorsOptions(options: { isProduction: boolean; corsOrigin?: string }) {
  const origins = (options.corsOrigin || '')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean);
  if (origins.length > 0) {
    return (request: Request) => {
      const origin = request.headers.get('origin');
      if (!origin || !origins.includes(origin)) return false as const;
      return { origin, credentials: false };
    };
  }
  // Native mobile apps do not use browser CORS; block cross-origin browser access in production unless explicitly allowed.
  return options.isProduction ? false : true;
}

export function configureDnsServers(options: { isProduction: boolean; dnsServers?: string }, applyServers = setServers): void {
  const configured = options.dnsServers?.trim();
  if (configured && ['system', 'none', 'default'].includes(configured.toLowerCase())) {
    return;
  }
  if (configured) {
    const servers = configured.split(',').map(s => s.trim()).filter(Boolean);
    if (servers.length > 0) applyServers(servers);
    return;
  }
  if (!options.isProduction) {
    // Atlas uses DNS SRV records; public resolvers help on local networks whose resolver rejects SRV lookups.
    applyServers(['8.8.8.8', '8.8.4.4']);
  }
}

/** GraphQL validation rule that rejects queries nested deeper than `maxDepth`. */
export function createMaxDepthRule(maxDepth: number) {
  return function maxDepthRule(context: ValidationContext): ASTVisitor {
    const fragments = new Map<string, FragmentDefinitionNode>();
    for (const def of context.getDocument().definitions) {
      if (def.kind === Kind.FRAGMENT_DEFINITION) {
        fragments.set(def.name.value, def);
      }
    }

    const measure = (selectionSet: SelectionSetNode, depth: number, visited: Set<string>): number => {
      let deepest = depth;
      for (const selection of selectionSet.selections) {
        if (selection.kind === Kind.FIELD) {
          const next = selection.selectionSet
            ? measure(selection.selectionSet, depth + 1, visited)
            : depth + 1;
          if (next > deepest) deepest = next;
        } else if (selection.kind === Kind.INLINE_FRAGMENT) {
          const next = measure(selection.selectionSet, depth, visited);
          if (next > deepest) deepest = next;
        } else if (selection.kind === Kind.FRAGMENT_SPREAD) {
          const name = selection.name.value;
          if (visited.has(name)) continue;
          const fragment = fragments.get(name);
          if (!fragment) continue;
          const nextVisited = new Set(visited);
          nextVisited.add(name);
          const next = measure(fragment.selectionSet, depth, nextVisited);
          if (next > deepest) deepest = next;
        }
      }
      return deepest;
    };

    return {
      OperationDefinition(operation) {
        const depth = measure(operation.selectionSet, 0, new Set());
        if (depth > maxDepth) {
          context.reportError(
            new GraphQLError(`Query exceeds maximum allowed depth of ${maxDepth}.`, {
              nodes: operation,
              extensions: { code: 'QUERY_TOO_DEEP' },
            }),
          );
        }
      },
    };
  };
}

/** Counts top-level mutation field invocations (including aliases and root fragments) for rate limiting. */
export function countRootMutationFields(document: DocumentNode): Map<string, number> {
  const counts = new Map<string, number>();
  const fragments = new Map<string, FragmentDefinitionNode>();
  for (const def of document.definitions) {
    if (def.kind === Kind.FRAGMENT_DEFINITION) {
      fragments.set(def.name.value, def);
    }
  }

  const collect = (selectionSet: SelectionSetNode, visited: Set<string>) => {
    for (const selection of selectionSet.selections) {
      if (selection.kind === Kind.FIELD) {
        const name = selection.name.value;
        counts.set(name, (counts.get(name) ?? 0) + 1);
      } else if (selection.kind === Kind.INLINE_FRAGMENT) {
        collect(selection.selectionSet, visited);
      } else if (selection.kind === Kind.FRAGMENT_SPREAD) {
        const name = selection.name.value;
        if (visited.has(name)) continue;
        const fragment = fragments.get(name);
        if (!fragment) continue;
        const nextVisited = new Set(visited);
        nextVisited.add(name);
        collect(fragment.selectionSet, nextVisited);
      }
    }
  };

  for (const def of document.definitions) {
    if (def.kind === Kind.OPERATION_DEFINITION && def.operation === 'mutation') {
      collect(def.selectionSet, new Set());
    }
  }
  return counts;
}
