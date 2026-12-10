# Phase 0 — Repo scaffold

## Objective

Create the initial StockVerse monorepo structure from Sections 3, 6.5, and 11 of `docs/BUILD_GUIDE.md`. This phase establishes runnable service health endpoints, API contract placeholders, local infrastructure placeholders, and CI checks without adding product behavior.

## Scope

- Add a pnpm workspace and minimal React/Vite/TypeScript application in `apps/web-3d`.
- Add minimal FastAPI applications for forecasting and routing, and a minimal Spring Boot inventory application, each exposing a health endpoint.
- Add placeholder OpenAPI documents under `packages/contracts`.
- Add PostgreSQL and an OSRM placeholder to Docker Compose, environment examples, ignore rules, and GitHub Actions service checks.
- Add a root README section describing the scaffold and local check commands.

## Implementation sequence

1. Create the workspace, application/service manifests, source files, and health checks.
2. Add contract placeholders before service implementation, preserving their status as the API source of truth.
3. Add Docker Compose and environment configuration with no committed credentials.
4. Add CI jobs that run the checks documented in root `AGENTS.md` for each service.
5. Run the available service checks and repository diff validation; report any environment limitations with exact output.

## Acceptance

- Each service has a minimal health endpoint and the frontend starts in demo mode without a backend.
- Compose configuration is valid and includes PostgreSQL plus an explicitly marked OSRM placeholder.
- CI contains independent checks for frontend, forecasting, inventory, and routing.
- No product features or real routing/data/model behavior are added.
