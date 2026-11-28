# ADR: Use the existing GraphQL API during migration

The mobile prototype connects to the existing AgroTech Node.js GraphQL API and its existing MongoDB database. The original schema already exposes accounts, products, and forum threads. This permits incremental migration without changing existing database collections or replacing the running web backend.

This is an interim deviation from the planned NestJS API. A future backend migration must preserve existing data and authentication, provide an explicit data migration where necessary, and verify permissions and concurrency before enabling transactional marketplace operations. The existing backend must be audited before production use; its current authentication has a development mock-token path and a fallback signing secret.

The prototype does not implement disease diagnosis, reservations, publishing, or community posting. The model archive still needs native runtime and image preprocessing parity checks before diagnosis can be enabled.
