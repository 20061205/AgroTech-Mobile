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

## Deploying `apps/api` over HTTPS

[`apps/api/Dockerfile`](../apps/api/Dockerfile) builds a multi-stage Node 24 Alpine image running `node dist/index.js` as the non-root `node` user (`PORT=4001`, `NODE_ENV=production`, with a built-in `/health` `HEALTHCHECK`).

### Option A — Managed Container PaaS (Render Free-Tier Terraform, Railway, Fly.io, Cloud Run)

For a **$0/month Render deployment** managed with Terraform (covering both `apps/api` and optional static web hosting for `apps/mobile`), see [`infra/terraform/README.md`](../infra/terraform/README.md).

For manual PaaS setup:

1. Point the service build context at `apps/api` using [`apps/api/Dockerfile`](../apps/api/Dockerfile) (and [`apps/api/.dockerignore`](../apps/api/.dockerignore)).
2. Configure environment variables in the host dashboard:
   - `NODE_ENV=production`
   - `MONGODB_URI`, `CROP_MONGODB_URI` (if separate), `JWT_SECRET`
   - `TRUST_PROXY=true` (so rate limiting reads `x-forwarded-for` from the platform load balancer)
   - `CORS_ORIGIN` (comma-separated web origin allowlist if hosting a browser app; omit for mobile-only)
   - `OPENWEATHER_API_KEY`, `TAVILY_API_KEY` (optional)
3. Set the release / pre-deploy command (or run once per deployment) to:

   ```sh
   node dist/ensure-indexes.js
   ```

4. Point the platform's liveness/readiness checks at `/health` and `/ready`.

### Option B — Self-Hosted VPS with Docker Compose + Automatic HTTPS (Caddy)

To automate VPS setup (UFW firewall, fail2ban, Docker, `.env`, Compose, Caddy HTTPS, and DB indexes) over SSH, use the Ansible playbook in [`infra/ansible/README.md`](../infra/ansible/README.md).

For manual VPS setup, [`infra/api/compose.yml`](../infra/api/compose.yml) and [`infra/api/Caddyfile`](../infra/api/Caddyfile) run `apps/api` behind Caddy with automatic Let's Encrypt TLS on ports `80` and `443`:

```sh
# 1. Populate apps/api/.env with production values (never commit .env)
# 2. Ensure A/AAAA DNS records for your API domain point to the VPS
cd infra/api
API_DOMAIN=api.yourdomain.com docker compose up -d --build
docker compose exec api node dist/ensure-indexes.js
```

### Post-Deploy Verification

```sh
curl -fsS https://api.yourdomain.com/health
curl -fsS https://api.yourdomain.com/ready
curl -fsS -X POST https://api.yourdomain.com/graphql \
  -H "Content-Type: application/json" \
  -d '{"query":"{ __typename }"}'
```

## CI/CD (GitHub Actions)

- **[`.github/workflows/ci.yml`](../.github/workflows/ci.yml)**: Runs on PRs and pushes to `main`—typechecks, builds, tests, and Docker-builds `apps/api`, typechecks and exports static web for `apps/mobile`, and validates `infra/api/compose.yml` + `infra/ansible/playbook.yml`.
- **[`.github/workflows/deploy-api.yml`](../.github/workflows/deploy-api.yml)**: Deploys `apps/api` to the VPS on merges to `main` touching `apps/api/**` or `infra/api/**` (or manual `workflow_dispatch`). Configure in GitHub **Settings → Secrets and variables → Actions**:
  - **Secrets**: `VPS_HOST` (`129.225.119.248`), `VPS_USER` (`ubuntu`), `VPS_SSH_KEY` (private SSH key contents).
  - **Variable** (optional): `API_DOMAIN` (`129-225-119-248.sslip.io`) to also verify external HTTPS `/health` and `/ready` after deploy.

## Mobile & Web Release Builds

See [`mobile-release-build.md`](./mobile-release-build.md) for configuring `EXPO_PUBLIC_GRAPHQL_URL=https://api.yourdomain.com/graphql`, EAS Android/iOS build profiles, and static web export.
