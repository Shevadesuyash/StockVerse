# Phase 9 — Admin controls and deployment hotfix

Implement on `feat/phase-9-admin-controls-hotfix`, created from main. First extend the inventory OpenAPI contract with an idempotent stock-adjustment request and StockItem response, then regenerate clients. Add an audited Flyway migration and transactional conditional stock updates that reject negative or reserved-stock violations and replay the original response on duplicate keys.

Repair forecasting container dependencies and configurable seed discovery, and capture Compose failure logs in CI. Bundle the MapLibre worker explicitly, exercise built assets through Vite preview, and fix HUD layout, attribution placement, SKU animation bounds, and chart contrast.

Add viewer/operator/admin UI capabilities in demo and live modes, with shared adjustment controls. These locally selected roles are UI capabilities, not authenticated server authorization; document that distinction. Persist deterministic demo adjustments through replay and expose events, shelf fill, KPIs, and network health from the same updated state. Live adjustments invalidate stock queries after the server confirms the update.

Verify replay and role guards with unit tests, SQL constraints/idempotency with PostgreSQL integration tests, and admin edits plus map navigation and zero HTTP failures with production-browser tests. Run forecasting checks, inventory Maven verify, all web checks including generated-client freshness and bundle budget, and git diff --check. Update README, review only scoped files for accidental secrets, commit, and push the feature branch without modifying main or the untracked evidence document.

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

## Phase 1 — Demo mode 3D store

### Objective

Build the frontend's first product experience entirely in deterministic client-side demo mode, using the folder boundaries in `docs/BUILD_GUIDE.md` Section 6.5.

### Implementation sequence

1. Add typed retail demo data and a seeded PRNG/simulator for stores, hub, SKUs, 60 days of history, daily ticks, stock events, forecasts, and local replenishment.
2. Add pure stock color and shelf-layout helpers with unit tests.
3. Build a lazy-loaded React Three Fiber store scene with instanced products, store architecture, camera, lighting, hover/click inspection, demand heatmap, and a low-quality mode.
4. Add Zustand-backed selection, filters, playback, speed, quality, and simulator actions; connect the HUD, SKU details, forecast/history chart, and timeline controls.
5. Add a Playwright demo-mode smoke test and wire browser installation/test execution into CI.
6. Update the README with run instructions and controls, then run all requested frontend checks and review the diff.

### Constraints and acceptance

- `VITE_DEMO_MODE=true` is the only supported mode in this phase; the frontend makes no network/backend calls.
- Use the fixed stock palette, a deterministic PRNG, and `InstancedMesh` rather than one mesh per product; enforce fewer than 3,000 instances and 150 draw calls.
- Keep the product scene lazy-loaded, use `frameloop="demand"`, cap DPR at 2, and let low quality disable expensive effects.
- Add no backend or contract changes. Document every new dependency and its purpose in the completion summary.
- Pass web lint, typecheck, Vitest, production build, Playwright smoke test, and `git diff --check`; report any toolchain limits exactly.

## Phase 2 — Delivery trucks and the dock

### Objective

Animate local replenishment orders through a visible back-of-store loading dock and show their lifecycle in the demo HUD.

### Implementation sequence

1. Extend simulator state with deterministic order records and `pending` → `in_transit` → `delivered` transitions driven by replenishment and truck-arrival events.
2. Shape the rear wall around a loading bay; add a shared-geometry low-poly delivery truck and instanced cartons.
3. Animate one truck per delivery run, cartons moving from truck to their target shelf, and stock counts/product instances filling smoothly. Invalidate frames only while an animation is active.
4. Add a compact order timeline linked to simulator orders/events and honor Low Quality mode.
5. Add Vitest lifecycle coverage and extend Playwright to create a manual order and verify its timeline stages.
6. Run web lint, typecheck, Vitest, build, Playwright smoke, and `git diff --check`.

### Constraints and acceptance

- Keep all order, inventory, and animation behavior client-side in demo mode; do not change contracts or backend services.
- Share memoized model assets, keep the whole scene below 150 draw calls, and leave R3F in demand mode while idle.
- The timeline reflects automatic and manual replenishments; each delivered order has a corresponding `truck_arrived` event.

## Phase 3 — Network map mode

### Objective

Add a lazy-loaded MapLibre network view in demo mode, showing the hub, store stock health, delivery routes, and active trucks, with a store selection transition into the existing 3D scene.

### Implementation sequence

1. Add map/store mode state and navigation while preserving the selected store in the shared demo state.
2. Add pure helpers for aggregate stock health and route interpolation, with focused unit tests.
3. Add a separate lazy MapLibre chunk using a locally defined style, GeoJSON hub/store routes, attributed map UI, and order-synchronized truck motion without external tile/API calls.
4. Extend browser coverage for mode switching, markers, attribution, store fly-in, and the existing WebGL store view; update README usage and dependency rationale.
5. Run lint, typecheck, unit tests, production build and bundle gzip inspection, Playwright smoke, and `git diff --check`.

### Constraints and acceptance

- Keep `VITE_DEMO_MODE=true` and zero backend/network calls; do not change contracts or services.
- Lazy-load the network map independently and keep initial gzipped JS below 400 KB excluding Three; do not increase the StoreCanvas chunk.
- Show `© OpenStreetMap contributors`, use the fixed stock palette, and animate only active demo orders.
- Keep the map stable with offline/sandboxed browsers and verify both Network → Store and existing Store interactions.

## Phase 4 — Inventory service

### Objective

Implement the Spring Boot inventory API with contract-first DTOs, PostgreSQL migrations, atomic stock reservations, idempotency, and deterministic TPOP replenishment suggestions.

### Implementation sequence

1. Define all inventory endpoints, request/response DTOs, errors, and schemas in the OpenAPI 3.1 contract.
2. Configure Spring Boot 3 / Java 21, Spring Data JPA, Flyway, PostgreSQL, Testcontainers, and CI; keep local seed data tiny and deterministic.
3. Implement stock reads, atomic conditional reservation updates, idempotent replay, reservation commit/release, TPOP suggestions, and replenishment order creation through explicit DTOs.
4. Add migration, API, idempotency, concurrency, TPOP, and contract drift tests.
5. Document endpoint usage and direct dependency reasons in README, then run inventory verification and repository diff checks.

### Constraints and acceptance

- Never return JPA entities from controllers; keep the OpenAPI contract as the source of truth and fail tests on drift.
- Reservation acquisition is one conditional SQL `UPDATE`; zero updated rows produce HTTP 409. Fifty parallel requests competing for one unit must yield exactly one 201 and forty-nine 409 responses.
- TPOP uses scheduled receipts, lead time, forecast error safety stock, and a documented service-level `z` assumption.
- No contract or service changes outside inventory and its required local seed/CI/docs configuration.

## Phase 5 — Forecasting service

### Objective

Implement a contract-first retail demand forecasting API with strict long-format and gap validation, deterministic local seed data, time-based model evaluation, and an explicit promoted-model rule.

### Implementation sequence

1. Define health, batch forecast, store/SKU forecast, and metrics schemas in the OpenAPI 3.1 contract.
2. Add a deterministic retail seed CSV and a long-format adapter that rejects missing daily timestamps unless `fill_gaps=true` is explicitly supplied.
3. Implement seasonal-naive, StatsForecast AutoETS, and MLForecast LightGBM tiers with the requested lags, rolling mean, calendar/promo features, and forecast intervals.
4. Evaluate models with chronological holdouts only; expose a non-naive model as promoted only when its held-out metrics beat seasonal naive.
5. Add request/schema/gap/backtest/API/OpenAPI-conformance tests, README usage, and dependency/license rationale.
6. Run pytest, Pyright, Ruff, and `git diff --check`, recording exact outputs and any local toolchain limits.

### Constraints and acceptance

- Preserve `packages/contracts` as the API source of truth and test route/DTO conformance automatically.
- Keep seed data small, deterministic, and self-contained; tests must not download external datasets or pretrained weights.
- Use only time-based splits and only promote a model that beats the naive seasonal baseline on held-out seed data.
- Do not modify `apps/web-3d`, `services/inventory`, or `services/routing`.

## Phase 6 — Routing service

### Objective

Implement a contract-first road matrix and multi-vehicle delivery planner using an OSRM MLD boundary and PyVRP, with deterministic fixtures for tests and offline development.

### Implementation sequence

1. Define health, OSRM matrix, and route-plan request/response schemas in the routing OpenAPI 3.1 contract.
2. Add a deterministic tiny routing fixture and small-extract OSRM preparation instructions/script; keep map data downloads out of CI.
3. Implement a configurable OSRM `/table` + `/route` client, deterministic fixture client, and coordinate-hash matrix cache.
4. Implement bounded PyVRP solving for capacity, vehicle shifts, delivery windows, per-stop ETAs, route geometries, and total distance; reject infeasible inputs and report solver timeouts clearly.
5. Add API/OpenAPI drift, golden route, matrix-cache, capacity/window, infeasibility, and timeout tests; document setup, endpoints, and dependency/license reasons.
6. Run routing pytest, Pyright, Ruff, and `git diff --check`, recording exact outputs and any local toolchain limits.

### Constraints and acceptance

- Never use OSRM `/trip` as a multi-vehicle solver; PyVRP performs assignment and sequencing.
- Keep route APIs mockable and make tests independent of Docker, the network, and large OSM downloads.
- Enforce a hard per-request solver time cap and return HTTP 422 when jobs cannot be routed within constraints.
- Do not modify `apps/web-3d`, `services/inventory`, or `services/forecasting`.

## Phase 7 — Live service integration

### Objective

Connect the existing demo-first web application to forecasting, inventory, and routing through generated contract types and same-origin API paths, while keeping `VITE_DEMO_MODE=true` fully offline and preserving the Phase 0–6 interfaces.

### Service URLs, gateway, and CORS

- The browser uses relative `/api/forecasting`, `/api/inventory`, and `/api/routing` paths only. Vite proxies these paths to `http://127.0.0.1:8000`, `:8080`, and `:8001` during local development.
- Compose serves the built SPA through an Nginx gateway on port 4173. Nginx routes the same prefixes to `forecasting:8000`, `inventory:8080`, and `routing:8000` on the Compose network and serves SPA fallback routes.
- Keep browser traffic same-origin, so production does not need wildcard CORS. Do not embed secrets or public API keys in Vite variables. If direct service access is needed for local API docs, allow only explicit localhost origins and the required methods/headers.
- Inventory uses `SPRING_DATASOURCE_URL=jdbc:postgresql://postgres:5432/stockverse`, and its database credentials come from Compose variables with local-only defaults. Service-to-service URLs remain internal Compose DNS names; browser URLs never depend on those names.

### Implementation sequence

1. Keep the existing forecasting, inventory, and routing OpenAPI files as the source of truth. Add a pinned generator script using `openapi-typescript` to write one checked-in type module per contract under `apps/web-3d/src/api/generated/`, plus a check script/CI step that regenerates to a temporary directory and fails on drift.
2. Add typed `openapi-fetch` clients with the service prefixes above, a shared TanStack Query provider, and narrowly typed query/mutation hooks. Keep API access out of the demo simulator; `VITE_DEMO_MODE=true` must not create clients, queries, or network requests.
3. In live mode, query forecast overlays and stock per selected store; submit atomic reservation, TPOP suggestion/order, and route-plan requests using the generated request/response types. Adapt service DTOs at the API boundary into the existing store/scene view models so demo and live UI share components.
4. Translate created replenishment orders into routing jobs, request a PyVRP plan, and pass returned geometry/ETAs into the existing network truck animation. Show explicit loading, empty, and service-error states without hiding a still-working demo mode.
5. Add build definitions for forecasting, inventory, and web; complete Compose with postgres, all APIs, the web gateway, service healthchecks, and deterministic seed setup. Seed Postgres through Flyway before inventory becomes healthy; mount/copy the tiny forecasting CSV before forecasting health; run web E2E only after all API healthchecks pass. Keep prepared OSRM data optional and use the routing fixture fallback in CI.
6. Add Playwright live Compose coverage for Network → Store → SKU forecast → replenishment order → route/stock update, and retain the existing zero-backend demo E2E. Add generated-client drift checking to CI and document URLs, startup/seeding order, demo/live flags, and dependencies.
7. Run all service checks from `AGENTS.md`, the Compose-backed live E2E, generated-client drift check, and `git diff --check`; record exact outputs and local Docker/browser limitations.

### Constraints and acceptance

- This phase may integrate the already-built Phase 1–6 branches, but its implementation belongs on a feature branch created from `main`; never commit to `main`.
- Do not alter API shapes to suit the UI; regenerate types from `packages/contracts/*.openapi.yaml` after a contract change.
- Demo mode remains deterministic and fully standalone with zero backend requests.
- Keep service credentials in untracked `.env`; only safe placeholders belong in `.env.example`.

## Phase 8 — Polish and ship

### Objective

Prepare the Phase 0–7 application for a public demo with a clear first-run experience, keyboard and color-blind accessibility, verified performance budgets, and static demo deployment configurations.

### Implementation sequence

1. Add an app loading/transition screen, a dismissible keyboard-operable onboarding tour, a guided camera path through store aisles and the loading dock, and opt-in Web Audio cues with a mute toggle and off by default.
2. Audit focus order, visible focus, accessible names/roles, dialog dismissal, reduced-motion behavior, and status labels/icons for the four stock colors. Keep `© OpenStreetMap contributors` visible in the Network view.
3. Add an initial-JS gzip audit that follows entry HTML script references and excludes lazy `three`/scene chunks; run a browser scene measurement for draw calls against the <150 budget. Keep InstancedMesh geometry/material sharing and `frameloop="demand"` behavior intact.
4. Build static demo mode with `VITE_DEMO_MODE=true`; configure Vercel, Netlify, and GitHub Pages SPA deployment with the correct base path. Keep runtime browser requests backend-free.
5. Complete `.env.example`, scan tracked files for secrets and untracked-data leaks, and check TODO/FIXME/HACK markers for an associated issue note or remove them.
6. Update README with architecture, local demo/live Compose commands, static deploy steps, and a 60-second walkthrough section with a recordable script and media placeholder.
7. Run web lint/typecheck/unit/build/demo Playwright, all forecasting/routing checks, inventory Maven verification including Testcontainers where available, bundle and draw-call audits, and `git diff --check`; report exact outputs and toolchain limits.

### Constraints and acceptance

- Create this branch from `main`, then include the existing Phase 1–7 application as its prerequisite history; do not change `main`.
- Keep `VITE_DEMO_MODE=true` static builds functional with zero backend requests.
- Sound remains disabled until the user explicitly unmutes; respect reduced motion and never rely on color alone for stock status.
- Do not commit credentials, local database files, OSM extracts, recordings, or generated test artifacts.
