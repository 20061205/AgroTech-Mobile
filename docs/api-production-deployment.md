# Backend (`apps/api`) Production Readiness & Hosting

This document summarizes the production build, health probes, and security controls added for `apps/api` on branch `api-production-readiness`.

## Build and Run

Production deployments compile TypeScript from `src/` into `dist/` instead of running `tsx` at runtime:

- **Config**: [`apps/api/tsconfig.build.json`](../apps/api/tsconfig.build.json) extends `tsconfig.json` with `rootDir: "src"`, `outDir: "dist"`, and `noEmit: false`. (`dist/` is ignored in [`apps/api/.gitignore`](../apps/api/.gitignore).)
- **Build**: `npm --prefix apps/api run build` (`tsc -p tsconfig.build.json`)
- **Start**: `npm --prefix apps/api start` (`node dist/index.js`)
- **Dev**: `npm --prefix apps/api run dev` (`tsx watch src/index.ts`)

[`apps/api/src/index.ts`](../apps/api/src/index.ts) handles `SIGINT` and `SIGTERM` by closing the HTTP server and MongoDB client connections, with a 10-second forced-exit fallback (`unref()`).

## Health and Readiness Endpoints

Configured in [`apps/api/src/server.ts`](../apps/api/src/server.ts) (`createYogaApp`):

- `GET /health` — Process liveness check provided by GraphQL Yoga (`200 OK`).
- `GET /ready` — Readiness check (`useReadinessCheck`) that runs `command({ ping: 1 })` against `MONGODB_URI` (and `CROP_MONGODB_URI` if separate). Returns `200 OK` when reachable, or `503 Service Unavailable` with `{ "status": "unavailable" }` so internal database hostnames and driver errors are not exposed.

## Environment Variables

Template: [`apps/api/.env.example`](../apps/api/.env.example).

| Variable | Required | Default / Behavior |
|---|---|---|
| `PORT` | No | `4001` (validated integer `1–65535`) |
| `NODE_ENV` | Recommended (`production`) | Enables production mode (see Security Controls below) |
| `MONGODB_URI` | Yes | Primary MongoDB connection string |
| `CROP_MONGODB_URI` | No | Defaults to `MONGODB_URI` |
| `JWT_SECRET` | Yes | Minimum 32 chars; placeholder strings are rejected |
| `CORS_ORIGIN` | No | Comma-separated allowed browser origins (`credentials: false`). When unset in production, cross-origin browser CORS is disabled |
| `TRUST_PROXY` | No | `false`; set `true` behind a reverse proxy so rate limiting reads the first IP in `x-forwarded-for` instead of only `req.socket.remoteAddress` |
| `DNS_SERVERS` | No | Comma-separated DNS IPs, or `system`/`none`/`default` to keep host DNS. In non-production when unset, defaults to `8.8.8.8,8.8.4.4` for MongoDB Atlas SRV lookups; in production when unset, host DNS is used |
| `RATE_LIMIT_MAX_REQUESTS` | No | Positive integer overriding the default `120`/min general `/graphql` rate limit |
| `OPENWEATHER_API_KEY` | No | Enables weather forecasts in the assistant |
| `TAVILY_API_KEY` | No | Enables unreviewed web-search fallback in the assistant |

## Security Controls

Implemented in [`apps/api/src/security.ts`](../apps/api/src/security.ts) and wired in [`apps/api/src/server.ts`](../apps/api/src/server.ts):

1. **Production Yoga defaults (`NODE_ENV=production`)**:
   - Disables GraphiQL (`graphiql: false`) and the Yoga landing page (`landingPage: false`).
   - Masks unexpected resolver errors (`maskedErrors: true`) while preserving explicit `GraphQLError` codes (`UNAUTHENTICATED`, `FORBIDDEN`, `OUT_OF_STOCK`, etc.).
2. **CORS allowlist (`resolveCorsOptions`)**:
   - In production without `CORS_ORIGIN`, cross-origin browser requests are blocked (`cors: false`). Native mobile apps do not rely on browser CORS.
   - When `CORS_ORIGIN` is set, only listed origins receive `Access-Control-Allow-Origin`.
3. **Request size & query depth limits**:
   - `maxRequestBodySize` is capped at `100_000` bytes (100 KB); larger payloads return HTTP `413`.
   - `createMaxDepthRule` limits selection-set depth (including inline fragments and fragment spreads) to `15` by default—allowing standard GraphQL introspection (depth `15`) while rejecting deeper queries with code `QUERY_TOO_DEEP`.
4. **In-memory rate limiting (`createRateLimiter`)**:
   - Uses fixed 60-second windows with bounded key tracking (`maxTrackedKeys = 10_000`) and returns HTTP `429` (`Retry-After` header and `RATE_LIMITED` error code):
     - General `/graphql` requests: `120` / min per IP (configurable via `RATE_LIMIT_MAX_REQUESTS`)
     - Auth mutations (`login`, `register`, counting aliased and fragment-spread root fields): `20` / min per IP
     - Assistant mutations (`sendAssistantMessage`, counting root fields): `30` / min per IP
   - **Scaling note**: Buckets are stored per Node process. If running multiple API replicas, add rate limiting at the API gateway / reverse proxy or back it with a shared store.

## Verification

Run from the repository root:

```powershell
npm --prefix apps/api run typecheck
npm --prefix apps/api run build
npm --prefix apps/api test
```

HTTP/security behavior is tested in [`apps/api/test/server.test.ts`](../apps/api/test/server.test.ts) using `yoga.fetch` (covering `/health`, `/ready` error masking, production GraphiQL/CORS/error masking, `413` body limits, query and fragment depth limits, general and aliased-auth `429` throttling, `TRUST_PROXY`, and `DNS_SERVERS`).

## Database Indexes, Secrets, and Atlas Lock-Down

### 1. Create / verify MongoDB indexes

[`apps/api/src/indexes.ts`](../apps/api/src/indexes.ts) defines idempotent indexes for all backend queries and replay-protection keys (including partial unique `clientMutationId` indexes on `products`, `orders`, `threads`, and `posts`, plus query/sort indexes on `assistantMessages`, `cropGuides`, `fertilizerGuides`, `diseaseGuides`, `marketPrices`, and `crops`):

```powershell
# Development (via tsx)
npm --prefix apps/api run db:indexes

# Production (compiled dist/ensure-indexes.js)
npm --prefix apps/api run db:indexes:prod
```

`npm --prefix apps/api run db:indexes:prod` can be run as a pre-deploy/release command before starting `npm --prefix apps/api start`.

### 2. Rotate credentials & separate environments

Before deploying publicly, rotate any development credentials and keep production isolated:

- Generate a fresh production `JWT_SECRET` (48 random bytes, URL-safe):

  ```powershell
  node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
  ```

- Create a dedicated MongoDB Atlas database user for production (scoped with `readWrite` on the production database only, e.g. `agrotech_prod`, rather than cluster-wide admin or shared dev credentials).
- Store `MONGODB_URI`, `CROP_MONGODB_URI` (if separate), `JWT_SECRET`, `OPENWEATHER_API_KEY`, and `TAVILY_API_KEY` only in your host's secret manager / environment settings—never in git or `apps/mobile`.

### 3. Lock down MongoDB Atlas Network Access

- Remove any broad `0.0.0.0/0` allowlist entry from MongoDB Atlas **Network Access**.
- Allowlist only the static egress IP(s) of your hosted `apps/api` service (or configure PrivateLink / VPC peering if supported by your Atlas tier and host).
- Enable automated Atlas snapshots/backups for recovery.

## Remaining Hosting Prerequisites (Next Steps)

- Deploy `apps/api` behind TLS (`https://.../graphql`) and point mobile builds (`EXPO_PUBLIC_GRAPHQL_URL`) to the HTTPS URL.
