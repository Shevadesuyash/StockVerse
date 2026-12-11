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

## Forecasting service (Phase 5)

The forecasting API reads its small deterministic, long-format sample from `infra/seed/forecasting_seed.csv`; it does not download external retail data. From `services/forecasting`, install with `python -m pip install -e '.[dev]'`, run with `uvicorn app.main:app --reload`, and verify with `pytest`, `pyright`, and `ruff check`.

Endpoints:

- `GET /health` reports service health.
- `POST /v1/forecast` accepts `series` rows with `unique_id`, `ds`, `y`, and optional `promo`, plus `horizon`; it returns the promoted model and forecast intervals. Gapped daily series return 422 unless the caller explicitly sets `fill_gaps: true`, which linearly interpolates missing demand and marks missing promo flags false.
- `GET /v1/forecast/{storeId}/{sku}?horizon=14` forecasts a seeded demo series.
- `GET /v1/metrics` reports MAE, RMSE, and sMAPE for seasonal naive, AutoETS, and LightGBM on a chronological 14-day holdout, plus the promoted model.

The pipeline checks seasonal naive first, then StatsForecast AutoETS and MLForecast LightGBM (lags 7/14/28, rolling mean 7, weekday, month, and promo). It promotes a model only when its holdout MAE beats seasonal naive; intervals use the promoted model's held-out absolute-error 90th percentile. Future promo values can be represented as promo covariates for clients that know them in advance.

### Phase 5 forecasting dependencies

- StatsForecast supplies AutoETS as a statistical accuracy floor ([Apache-2.0](https://github.com/Nixtla/statsforecast)).
- MLForecast supplies lag/rolling/calendar feature generation ([Apache-2.0](https://github.com/Nixtla/mlforecast/blob/main/LICENSE)).
- LightGBM supplies deterministic gradient-boosted regression ([MIT](https://github.com/lightgbm-org/LightGBM/blob/main/LICENSE)).
- NumPy and pandas provide numeric metrics and long-format date/dataframe operations.
- `pandas-stubs` adds typed pandas APIs so Pyright can check the adapter and forecasting pipeline under strict mode.
- PyYAML is a development dependency used by the test that compares routes and Pydantic schemas to the OpenAPI source contract.
