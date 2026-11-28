# AgroTech GraphQL API

This is an initial migration backend. It exposes a GraphQL endpoint at `/graphql` and reads the existing `users`, `products`, `categories`, `threads`, and `posts` collections without modifying their schemas. Crop recommendation operations call the existing FastAPI service on the server side; mobile clients communicate only with GraphQL. The Python service must remain private and separately running.

## Run locally

1. Run `npm install` in this directory and copy `.env.example` to `.env`.
2. Set `MONGODB_URI` to the **same database name** used by the original GraphQL server. Use a test database when developing. Set `JWT_SECRET` to the original server's signing secret if existing tokens must remain valid; it must be at least 32 characters. Changing it invalidates existing tokens.
3. Set `FASTAPI_URL` to the internal address of the existing AI service. Start that service using its own Python dependencies and model files.
4. Run `npm run dev` and configure the mobile app's `EXPO_PUBLIC_GRAPHQL_URL` to point to this server's `/graphql` endpoint. `npm test` and `npm run typecheck` check the backend.

The current implementation supports login, `me`, products, forum thread summaries, and location/manual crop recommendations. There are no price prediction endpoints. This is not yet a replacement for the original full GraphQL API: registration, marketplace mutations, reservations, forum writes, crop details, chat, and disease inference are not implemented. Existing FastAPI chat sessions have no safe user ownership boundary and should not be exposed until redesigned. Disease classification remains intended for on-device ONNX inference.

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
