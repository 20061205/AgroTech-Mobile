# ADR 004: Native marketplace and community vertical slice

## Status

Accepted.

## Decision

The TypeScript GraphQL migration service now owns mobile-facing listing, order,
community, crop-guide, and market-observation contracts. It continues to read
the legacy MongoDB product, thread, post, and category collections while
creating new native orders in the `orders` collection.

The service does not call FastAPI and has no price-prediction field. Official
market observations are displayed separately from farmer-set listing prices.
No crop, fertilizer, disease, weather, or market data is seeded: these values
must come from a reviewed source or authorized ingestion process.

## Consequences

- Creating listings, orders, questions, and replies requires a JWT identity and
  uses a client mutation ID for replay protection.
- An order conditionally decrements available listing inventory before writing
  its immutable price snapshot. A full MongoDB transaction/replica-set
  hardening pass remains required before production release.
- The mobile scanner and assistant remain visibly unavailable until validated
  model artifacts, curated knowledge, provider adapters, and their tests exist.
