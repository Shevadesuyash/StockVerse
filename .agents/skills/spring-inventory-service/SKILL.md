---
name: spring-inventory-service
description: Implement the Spring Boot inventory service with atomic stock reservations, idempotency, and TPOP replenishment.
---
- Java 21, Spring Boot 3, Spring Data JPA, Flyway migrations, PostgreSQL.
- Reservation must be a single conditional UPDATE; zero rows updated = insufficient stock (HTTP 409).
- Idempotency-Key header or field: duplicate requests return the original result.
- Tests: Testcontainers Postgres; a test firing 50 concurrent requests for 1 remaining unit must yield exactly 1 success.
- OpenAPI must match packages/contracts; fail the build on drift.
- Never expose entities directly; use DTOs.
