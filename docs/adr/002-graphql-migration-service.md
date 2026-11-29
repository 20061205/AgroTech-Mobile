# ADR: Incremental GraphQL migration service

The first backend slice uses TypeScript and GraphQL Yoga in `apps/api`, reads the existing MongoDB collections, and calls the existing crop recommendation service privately. It supports the mobile prototype's read and login operations without modifying the original project. This is an interim deviation from the planned NestJS modular monolith: it makes the existing contract and data accessible while the migration is implemented in tested slices. NestJS adoption and removal of the Python service remain future architectural decisions.

The original service's unsafe global chat session operations and its rice prediction routes are not exposed. Local ONNX crop disease prediction is independent of this backend. The new API must not be described as a full replacement until the missing operations and production controls are implemented and tested.
