# ADR 003: Retire the legacy FastAPI bridge from the mobile API

## Status

Accepted.

## Context

The first migration service proxied crop recommendation requests to the old FastAPI application. Its model outputs and chat-session behaviour have not been approved for the farmer-facing mobile platform.

## Decision

The mobile GraphQL API does not call the legacy FastAPI service and does not expose price prediction. Existing MongoDB marketplace and community collections remain read-compatible while their GraphQL contracts are migrated in tested vertical slices. Native account registration is the first replacement write operation.

Curated guides, provider-backed weather and market data, and assistant responses will be introduced only when their reviewed source data and adapters are available. On-device diagnosis requires a validated model manifest and test artifacts before it is enabled.

## Consequences

`FASTAPI_URL`, the service wrapper, tests, and recommendation GraphQL fields are removed. Existing users may continue to sign in; new accounts use bcrypt hashes and can select only farmer/customer roles. No mobile route claims to provide ML recommendations or price prediction.
