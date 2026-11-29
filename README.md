# AgroTech Mobile — project plan

For local backend, mobile, emulator, and physical-phone startup instructions, see [`RUNNING.md`](RUNNING.md).

Build an Android and iOS app from the existing AgroTech web project. The mobile app will call **GraphQL only** for application data and actions. Keep the existing web app and backend as references while migrating features.

## GraphQL backend

The new backend is in `apps/api`; see its README for MongoDB and FastAPI configuration. It currently supports mobile browsing, login, and crop recommendation queries. The original GraphQL server still supplies functionality not yet migrated.

## Mobile prototype

The initial Expo app is in `apps/mobile`. It reads products and forum threads from the existing GraphQL server and supports sign-in with an existing account. Install dependencies in that directory, copy `.env.example` to `.env`, and set `EXPO_PUBLIC_GRAPHQL_URL` to the GraphQL endpoint reachable from your device. `10.0.2.2` works for the Android emulator; a physical device needs a reachable server address. Start the existing backend in `../AgroTech/backend/server` with its existing `MONGODB_URI` and `JWT_SECRET`, then run `npm start` in `apps/mobile`. Use HTTPS outside local development.

This is an early prototype, not the complete system described below. Diagnosis, marketplace writes, forum interactions, and a production-ready backend are still to be implemented. See `docs/adr/001-existing-graphql-api.md`.

## Starting point

- Source project: `../AgroTech/frontend` (Next.js/TypeScript) and `../AgroTech/backend/server` (Node.js/Apollo Server/MongoDB).
- Existing GraphQL endpoint: `/graphql` (the server defaults to port `4001` locally). Its schema is in `../AgroTech/backend/server/src/schema/typeDefs.js`.
- GraphQL already covers registration/login, current user, forum categories/threads/posts, products/search/nearby products, and reservations.
- Some web features still use Next.js routes, the Python AI service, or a separate upload endpoint. They need GraphQL operations before they can appear in a GraphQL-only mobile app.
- An initial Expo mobile application has been scaffolded under `apps/mobile`.

## Proposed mobile stack

- **Expo + React Native + TypeScript** for a shared Android/iOS codebase; **Expo Router** for screens and navigation.
- **Apollo Client** for GraphQL queries, mutations, pagination, caching, and request error handling. Use typed operations generated from the backend schema when the app is scaffolded.
- **Expo SecureStore** for the GraphQL JWT. Send `Authorization: Bearer <token>` on authenticated operations; clear the token and Apollo cache on logout or expiry. Do not carry over the web app's `localStorage` or NextAuth session code.
- Use Expo device modules only where needed (for example image picker and location). Ask for location permission only when the user opens nearby products.

Architecture: **mobile screens → Apollo Client → GraphQL API → existing services/database**. The backend can continue using its internal services, but the mobile client should have one application API boundary.

## Feature scope and API work

| Mobile feature | Current backend support | Plan |
| --- | --- | --- |
| Sign up, sign in, session, profile | `register`, `login`, `me` | Build first; confirm token expiry and error behavior. Add profile update mutation if editing is required. |
| Marketplace browse/search/detail/nearby | `products`, `product`, `searchProducts`, `nearbyProducts` | Build in MVP; support loading, empty, and offline states. |
| Seller product management | `createProduct`, `updateProduct`, `deleteProduct` | Build in MVP after image upload is available through GraphQL. |
| Buyer reservations | `createReservation`, `myReservations`, `cancelReservation`, `fulfillReservation` | Build in MVP; verify ownership and status transitions on the server. |
| Community forum | Categories, threads, posts, replies, likes, and related mutations | Build in MVP; use pagination for lists. |
| Crop planning, recommendations, crop details | Web/AI routes; absent from current GraphQL schema | Add GraphQL types, queries, and mutations backed by the existing service, then build mobile screens. |
| Calendar/tasks, chat, price prediction | Web routes or separate service; absent from current GraphQL schema | Add only after API contract and persistence needs are defined; target a later release. |
| Photos | Server currently exposes `POST /upload` outside GraphQL | Add a GraphQL image upload mutation that stores the file on the server and returns its URL. Verify the mobile client's multipart GraphQL support before photo screens ship. |

**MVP:** authentication, marketplace, product listings, reservations, and forum. Crop planning, chat, calendar, price prediction, notifications, and analytics are follow-up work until their GraphQL contracts exist. Do not treat web UI pages as proof that a mobile API is ready.

## Delivery phases

These are work packages, not fixed dates. Complete the acceptance checks before starting the next phase.

### 1. Backend contract and setup

- Run the existing GraphQL server and exercise `login`, `me`, `products`, `threads`, and `myReservations` against a test database.
- Record required fields, errors, auth rules, pagination, and product/reservation status rules in GraphQL operation files.
- Add the GraphQL photo upload mutation and any other missing operations needed for MVP. Ensure authenticated resolvers enforce ownership; the client must not be trusted for `farmerId` or `buyerId`.
- Provide a reachable **HTTPS** GraphQL URL for devices; `localhost` on a phone points to the phone, not the development computer.

**Done when:** every MVP screen has a documented GraphQL query or mutation and a working response from the test backend.

### 2. Mobile foundation

- Scaffold the Expo TypeScript app in this folder, keeping this README.
- Set up Expo Router, an Apollo provider, environment-specific GraphQL URL, typed operations, secure token storage, and a small reusable UI system.
- Implement loading, empty, retry, and error views; protect authenticated routes.
- Add basic accessibility: readable text, touch targets, labels, and keyboard-safe forms.

**Done when:** the app runs on an Android emulator and an iOS simulator or physical iPhone, and signs in to the GraphQL backend.

### 3. MVP screens

- Build sign up/sign in, home, product list/search/detail, nearby products, seller listings and editor, reservation list/actions, and forum list/thread/create/reply.
- Wire all forms to GraphQL mutations, refresh or update the Apollo cache after writes, and handle server validation errors.
- Make image selection and upload part of the seller/forum workflow after the GraphQL photo contract is ready.

**Done when:** a farmer can publish a listing, a buyer can reserve it, and users can post and reply in the forum on real devices.

### 4. Quality and release

- Add focused tests for auth state, GraphQL error handling, and the listing/reservation flows; test the server's authorization and reservation rules.
- Test Android and iOS with slow/interrupted networks, expired tokens, denied location permission, and large images.
- Configure app identity, icons, splash screen, privacy details, build profiles, and a staging backend; distribute a small beta before store submission.

**Done when:** the MVP passes the device test checklist and a beta build uses the staging GraphQL endpoint successfully.

### 5. Later features

Expose crop data/recommendations, task calendar, chat, and price prediction through GraphQL one feature at a time, then add their mobile screens. Add push notifications only after deciding which events should trigger them and how device tokens are registered through GraphQL.

## Suggested app structure (after scaffolding)

```text
AgroTech-Mobile/
  app/                 # Expo Router screens
  src/components/      # Shared mobile UI
  src/features/        # Auth, marketplace, reservations, forum
  src/graphql/         # Operations, generated types, Apollo setup
  src/lib/             # Secure storage and app configuration
  assets/              # Images and fonts
```

## First implementation tasks

1. Confirm the MVP feature list and the GraphQL URL for development/staging.
2. Test the existing schema against realistic accounts and sample data; fix any missing authorization or contract issues.
3. Implement and test a GraphQL image upload mutation on the backend.
4. Scaffold Expo in this folder, connect Apollo, and complete the sign-in → `me` flow.
5. Deliver marketplace and reservations, then forum, using the acceptance checks above.

## References

- [Expo project setup](https://docs.expo.dev/get-started/create-a-project/)
- [Expo TypeScript guide](https://docs.expo.dev/guides/typescript/)
- [Apollo Client with React Native](https://www.apollographql.com/docs/react/integrations/react-native)
- [Expo SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/)
