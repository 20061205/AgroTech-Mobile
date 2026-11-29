# AgroTech GraphQL API

The assistant offers authenticated, owner-scoped GraphQL message history and a topic-based flow for reviewed crop guides, sourced market observations, app help, and directions to the on-device scanner. Weather and unrestricted AI chat are not connected. No model provider or raw leaf image is sent to the server. The assistant does not interpret a free-text question; it answers according to the selected topic and crop. Apply normal database backups and access controls to the `assistantMessages` collection.

This is an initial GraphQL migration backend. It exposes a GraphQL endpoint at `/graphql` and reads the existing `users`, `products`, `categories`, `threads`, and `posts` collections without modifying their schemas. Mobile clients communicate only with GraphQL; this service does not call the legacy FastAPI backend.

## Run locally

1. Run `npm install` in this directory and copy `.env.example` to `.env`.
2. Set `MONGODB_URI` to the **same database name** used by the original GraphQL server. Use a test database when developing. Set `JWT_SECRET` to the original server's signing secret if existing tokens must remain valid; it must be at least 32 characters. Changing it invalidates existing tokens.
3. Run `npm run dev` and configure the mobile app's `EXPO_PUBLIC_GRAPHQL_URL` to point to this server's `/graphql` endpoint. `npm test` and `npm run typecheck` check the backend.

The current implementation supports registration, login, `me`, products, and forum thread summaries. There are no FastAPI-backed recommendation or price-prediction endpoints. This is not yet a replacement for the original full GraphQL API: marketplace mutations, reservations, forum writes, crop details, chat, and disease inference are not implemented. Disease classification remains intended for on-device ONNX inference after validated model artifacts are supplied.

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
