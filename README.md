# StockVerse

StockVerse is a 3D AI supply chain platform. The repository contains the Phase 0 service scaffold, the Phase 1–3 client-side demo, and the Phase 4 inventory API.

## Local development

- Web: `pnpm install`, then `pnpm --filter @stockverse/web-3d dev` (opens the 3D store in demo mode)
- Python services: install each service's `pyproject.toml` dependencies, then run `uvicorn app.main:app --reload` from its service directory.
- Inventory: `cd services/inventory && mvn spring-boot:run`
- Infrastructure: `docker compose -f infra/docker-compose.yml up`

Copy `.env.example` to `.env` to customize local settings. Do not commit `.env`.

## Checks

The web checks are `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` from `apps/web-3d`. Python service checks are `pytest`, `pyright`, and `ruff check`. Inventory uses `mvn -B verify` with Java 21.

## Phase 1: 3D store demo

The frontend forces `VITE_DEMO_MODE=true`; it uses a seeded client-side dataset and makes no backend or external asset requests. The demo contains three stores, a distribution hub, 80 retail SKUs, and 60 days of generated sales history. Its simulator advances one day per tick and records sales, stockouts, replenishment orders, and delivery arrivals.

Controls:

- Select a store and category from the top bar.
- Turn on **At risk** to focus the scene on low-cover and critical SKUs.
- Turn on **Demand heat** to tint the floor and shelves by forecast demand.
- Turn on **Low quality** to disable shadows, bloom, and shopper figures.
- Hover a shelf to see its SKU, stock, and days of cover. Click a shelf to open its forecast and stock panel.
- Use **Create replenishment** to add a local demo order.
- Scrub the timeline or use play/pause and the speed selector to simulate daily demand.
- Orders move through pending, in transit, and delivered in the delivery queue. Playing the simulation animates a truck at the rear loading dock, cartons moving to shelves, and stock filling back up.

## Phase 1 frontend dependencies

- React Three Fiber, Three.js, and Drei build and light the procedural store scene, orbit camera, labels, and instanced products.
- React Three Postprocessing adds bloom for critical shelf alerts.
- Zustand holds the local simulator, filters, selection, and playback controls.
- Recharts draws the demand forecast and stock history.
- r3f-perf displays draw-call and frame diagnostics during development.
- Playwright runs the browser smoke test against Chromium/WebGL.

## Phase 3: Network mode

Use the **Network** and **Store** tabs in the top bar. The Network view shows the distribution hub, three store cards, aggregate stock health, schematic delivery routes, and trucks for orders currently in transit. Store cards fly the map toward that location, then open that exact store in the 3D Store mode. The map footer displays the required `© OpenStreetMap contributors` attribution; routes and the muted basemap are generated locally for this offline-safe demo. No tile provider, API key, backend, or external request is used.

### Phase 3 frontend dependency

- MapLibre GL JS (`maplibre-gl`) supplies the interactive map canvas, GeoJSON route layers, navigation controls, and marker positioning. The map is lazy-loaded as a separate chunk and uses a local style so demo mode works without network access.

## Inventory service (Phase 4)

The Spring Boot inventory service uses PostgreSQL and Flyway migrations. Run it with Java 21 and Maven from `services/inventory` using `mvn spring-boot:run`; configure the database with `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, and `SPRING_DATASOURCE_PASSWORD`. The local Compose database defaults are in `infra/docker-compose.yml`. `infra/seed/inventory.csv` documents the tiny deterministic starter data, which Flyway also installs for local development and CI.

The service exposes `GET /v1/stores/{id}/stock`, reservation create/commit/release endpoints, TPOP suggestions at `GET /v1/replenishment/suggestions?storeId=...`, replenishment order creation, and `GET /health`. Reservations use one conditional stock update and accept an idempotency key in the request or `Idempotency-Key` header. TPOP safety stock uses z = 1.65 (a one-sided 95% service level). Controllers return DTOs; JPA entities stay internal. `packages/contracts/inventory.openapi.yaml` is the API source of truth, and a test checks route and DTO field drift.

Inventory verification is `mvn -B verify` from `services/inventory`; it runs Flyway, Testcontainers PostgreSQL integration, contract drift, idempotency, TPOP, and 50-way reservation concurrency checks. The workflow provisions Temurin Java 21 and runs this command.

### Phase 4 inventory dependencies

- Spring Data JPA maps reservation and replenishment records.
- Flyway manages PostgreSQL schema and deterministic seed migrations.
- PostgreSQL JDBC supplies the production database driver and atomic conditional updates.
- Spring validation checks API DTO input constraints.
- Testcontainers JUnit and PostgreSQL start an isolated real database for migration, idempotency, TPOP, and concurrency tests.
- SnakeYAML reads the OpenAPI contract in the drift test.
