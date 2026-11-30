# AgroTech GraphQL API

The assistant offers authenticated, owner-scoped GraphQL message history and deterministic topic flows for reviewed MongoDB crop guides, sourced MongoDB market observations, OpenWeather forecasts, and on-device disease results. If an internal source has no answer, the server can use Tavily Search as a clearly labelled, unreviewed fallback. Raw leaf images never leave the phone; only validated model labels and scores are submitted. Apply normal database backups and access controls to the `assistantMessages` collection.

This is an initial GraphQL migration backend. It exposes a GraphQL endpoint at `/graphql` and reads the existing `users`, `products`, `categories`, `threads`, and `posts` collections without modifying their schemas. Mobile clients communicate only with GraphQL; this service does not call the legacy FastAPI backend.

## Run locally

1. Run `npm install` in this directory and copy `.env.example` to `.env`.
2. Set `MONGODB_URI` to the **same database name** used by the original GraphQL server. Set `CROP_MONGODB_URI` to the database containing `crops` (it may be the same URI). Use a test database when developing. Set `JWT_SECRET` to the original server's signing secret if existing tokens must remain valid; it must be at least 32 characters. Changing it invalidates existing tokens.
3. For weather, set `OPENWEATHER_API_KEY`. For web fallback, set `TAVILY_API_KEY`. These credentials stay on the API server and must never use an `EXPO_PUBLIC_` prefix.
4. Declining or cancelling an order restores listing stock inside a **MongoDB transaction**, which requires a replica set. MongoDB Atlas clusters already are one. For a local `mongod`, start it as a single-node replica set (`mongod --replSet rs0`, then run `rs.initiate()` once in `mongosh`).
5. Run `npm run dev` and configure the mobile app's `EXPO_PUBLIC_GRAPHQL_URL` to point to this server's `/graphql` endpoint. `npm test` and `npm run typecheck` check the backend.

The assistant reads `cropGuides`, `diseaseGuides`, and `marketPrices` from the main database and `crops` from the crop database. Only reviewed guides with source metadata and sourced numeric prices are returned as internal facts. Disease classification runs in the mobile ONNX pipeline; the API validates the model bundle, labels, and scores before looking up a reviewed disease guide. There are no rice-price-prediction or FastAPI dependencies.

Location recommendations intentionally disable default environmental data. The legacy service's model, data providers, output calibration, and agronomic claims require independent validation; confidence values are model scores, not guarantees. Do not expose the legacy service publicly.

## Examples

```graphql
query {
  cropRecommendations(location: "Matale, Sri Lanka") {
    crop
    confidence
    suitability
  }
}
```

```graphql
query Manual($input: ManualCropInput!) {
  manualCropRecommendations(input: $input) {
    crop
    confidence
  }
}
```

Variables: `{"input":{"nitrogen":40,"temperature":25,"humidity":75,"ph":6.5,"rainfall":100}}`

The legacy server permits weak fallback JWT secrets and development mock tokens. The new service requires an explicit strong secret and rejects mock tokens. Audit existing collection contents, access control, authentication rate limiting, input limits, and deployment settings before public use.
