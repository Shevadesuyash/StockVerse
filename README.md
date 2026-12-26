# StockVerse

**A 3D retail supply-chain control tower, built with Codex.** Explore shelf stock, forecast demand, plan replenishment, and follow deliveries between a distribution hub and stores.

[Open the live demo](https://shevadesuyash.github.io/StockVerse/) · [Contest evidence pack](CODEX_EVIDENCE_PACK.md) · [Merged Phase 9 PR #1](https://github.com/Shevadesuyash/StockVerse/pull/1)

## Contest submission: Build with Codex

Prepared for the **GeeksforGeeks × OpenAI Build with Codex: One-Month Challenge**. The [evidence pack](CODEX_EVIDENCE_PACK.md) maps the work across Understand, Plan, Build, Test, Review, Document, Ship, and Automate, with commit links, recorded model/effort metadata, verification results, and limitations. Codex assisted implementation, debugging, testing, and documentation using [repository instructions](AGENTS.md), [ExecPlans](.agent/PLANS.md), and [project skills](.agents/skills/).

Git author dates span **December 10–26, 2026**. The submitter confirms that the workshop date places this span within the one-month window; the exact workshop date and independent organizer confirmation are not logged. Unavailable token costs, selection rationales, and review-bot findings remain **not logged**. No contest award or acceptance is claimed.

The Markdown evidence pack is below the form's stated **10 MB** upload limit. A PDF export and completed walkthrough recording are not included; the linked storyboard below is a capture guide. No private session transcripts or credentials are included in the submission.

## Delivered scope and verified release

Phases **0–9** include the repository scaffold, procedural 3D store, loading dock and trucks, Network map, inventory API, forecasting pipeline, routing solver, live integration, release polish, and Admin stock controls. Warehouse and truck bin-packing modes remain future work.

- **Standalone demo:** three stores, one hub, 80 SKUs, 60 days of deterministic history, no backend calls, and a local map style.
- **Live services:** FastAPI forecasting, Spring Boot/PostgreSQL inventory with atomic reservations and adjustments, and PyVRP routing with an optional OSRM road graph.
- **CI:** [PR #1's final run](https://github.com/Shevadesuyash/StockVerse/actions/runs/51903510501) passed **6/6 jobs**, including `live-compose-e2e`. [Main CI](https://github.com/Shevadesuyash/StockVerse/actions/runs/51904030427) and [Pages deployment](https://github.com/Shevadesuyash/StockVerse/actions/runs/51904030471) succeeded for merge `7096f88`. These are recorded run results, not a claim about every future commit.
- **Pages browser check:** zero console/page errors and zero HTTP 4xx/5xx responses in the checked sequence; Network rendered WEST HUB, three store markers and routes; Admin changed SKU-001 from **14 → 13**. Pages runs demo data, not publicly hosted backend services.

## Quick start

For the frontend, use Node.js 22 and Corepack with the pinned pnpm version in `package.json`. From the repository root:

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm --filter @stockverse/web-3d dev
```

Open the local URL printed by Vite. Dismiss the guide, switch between **Store** and **Network**, choose a SKU, and inspect its forecast. Select **Operator** to create replenishment orders, or **Admin** to enter a stock target and reason. Use play/pause and timeline scrubbing to see sales and deliveries. Sound is off by default.

For the complete local stack, install Docker with Compose, optionally copy `.env.example` to an ignored `.env`, then run:

```sh
docker compose -f infra/docker-compose.yml up --build --wait
```

Open http://localhost:4173. For startup diagnostics use `docker compose -f infra/docker-compose.yml logs --no-color`; stop with `docker compose -f infra/docker-compose.yml down`. Direct service development additionally requires Python 3.11 and Java 21/Maven. PostgreSQL is provided by Compose. See the service sections below for endpoints and dependencies.

## Repository guide

| Path | Purpose |
|---|---|
| `apps/web-3d` | React, Vite, R3F/Three.js, MapLibre, Zustand and generated API clients |
| `services/forecasting` | FastAPI, StatsForecast, MLForecast and LightGBM |
| `services/inventory` | Spring Boot, atomic stock operations, Flyway and PostgreSQL |
| `services/routing` | FastAPI, PyVRP and OSRM client/fallback |
| `packages/contracts` | OpenAPI source of truth and shared schemas |
| `infra` | Compose, Nginx, tiny seeds and OSRM preparation |
| `docs`, `.agent`, `.agents` | Build guide, plans, storyboard and working skills |

## Verification commands

Run frontend checks from the repository root; build before the preview-based browser test:

```sh
corepack pnpm --filter @stockverse/web-3d api:check
corepack pnpm --filter @stockverse/web-3d lint
corepack pnpm --filter @stockverse/web-3d typecheck
corepack pnpm --filter @stockverse/web-3d test
corepack pnpm --filter @stockverse/web-3d build
corepack pnpm --filter @stockverse/web-3d exec playwright install chromium
corepack pnpm --filter @stockverse/web-3d test:e2e
git diff --check
```

Run `pytest`, `pyright`, and `ruff check` in each Python service's activated environment after installing `.[dev]`. Run `mvn -B verify` in `services/inventory` with Java 21 and Docker running; missing Docker fails the integration gate. Against an already healthy live Compose stack, run `corepack pnpm --filter @stockverse/web-3d test:e2e:live`. Exact historical outcomes and environment failures are retained in the evidence pack.

## Phase 9: stock controls and production fixes

For subpath deployment tests, set `VITE_BASE_PATH=/stockverse/` for both build and preview, and `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173/stockverse/` for Playwright.

The Role selector defaults to Viewer (read-only). Operator enables replenishment and reservations; Admin additionally enables stock recounts. Select a SKU, use the -5/-1/+1/+5 buttons or enter an exact target, choose a reason, and press Update Stock. Demo adjustments are deterministic records retained when scrubbing the timeline; stock, shelf colors/fill, overview totals, activity feed, and network health use the same state. Reloading the page starts a fresh demo.

Live adjustments use `POST /v1/stock/adjust` with `storeId`, `sku`, exactly one of `delta` or `targetOnHand`, `reason`, and `idempotencyKey`. PostgreSQL atomically rejects counts below reserved stock, audits successful requests in `stock_adjustments` (Flyway V4), and returns the original StockItem for identical retries. Reusing a key with a different payload returns 409. The live UI refreshes inventory and replenishment suggestions after success.

The selectable roles are local UI capabilities, **not authentication or server authorization**. Do not expose these mutation APIs to untrusted users without an authenticated authorization gateway. No authentication credentials are bundled in the client.

Forecasting containers install `libgomp1` for LightGBM's OpenMP runtime and set `FORECASTING_SEED_PATH=/app/infra/seed/forecasting_seed.csv`; local runs fall back to the repository seed. Inventory includes the existing SnakeYAML dependency at runtime so packaged YAML configuration loads correctly. Nginx serves `.mjs` workers as JavaScript. Forecasting resolves missing inventory IDs through explicit seed aliases (`SKU-001` → `sku-rice`, `SKU-002` → `sku-milk`) without altering seed data. Compose CI prints service logs on failure.

Run `pnpm --filter @stockverse/web-3d build` before `pnpm --filter @stockverse/web-3d test:e2e`: browser tests now use Vite preview and verify shipped assets, Admin edits, network markers/routes, and zero HTTP errors. MapLibre's worker is emitted as a Vite asset honoring `VITE_BASE_PATH`. For live setup use `docker compose -f infra/docker-compose.yml up --build --wait`.

## Phase 8: release polish

```mermaid
flowchart LR
  Browser[React + Vite demo / live UI] --> WebGL[Three.js + React Three Fiber store]
  Browser --> Map[MapLibre network map]
  Browser -->|same-origin /api routes| Gateway[Nginx API gateway]
  Gateway --> Forecast[FastAPI forecasting]
  Gateway --> Inventory[Spring inventory]
  Gateway --> Routing[FastAPI + PyVRP routing]
  Inventory --> Postgres[(PostgreSQL + Flyway)]
  Routing -. optional MLD .-> OSRM[OSRM]
```

### Local demo and Docker

The quickest run is `corepack pnpm install --frozen-lockfile` followed by `corepack pnpm --filter @stockverse/web-3d dev`. Demo mode defaults to `VITE_DEMO_MODE=true`, uses deterministic local data, and makes no backend or external map requests. On first visit, the dismissible guide introduces the Network and Store views. Use **Story tour** to fly across the entrance, aisles, and loading dock; sound effects are muted until explicitly enabled. The keyboard SKU selector provides a non-canvas route to shelf details. OSM attribution is displayed in the Network view.

To run the complete local stack, copy `.env.example` to `.env` for optional port overrides and run `docker compose -f infra/docker-compose.yml up --build --wait`. The file documents `VITE_DEMO_MODE` (static demo build), `VITE_BASE_PATH` (static path prefix), `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_PORT`, `OSRM_DATA_FILE`, `OSRM_PORT`, `ROUTING_PORT`, `ROUTING_OSRM_FALLBACK`, `ROUTING_OSRM_URL`, `WEB_PORT`, and `WEB_DEMO_MODE`. Defaults are for local development only; keep real credentials in the ignored `.env` or deployment secret settings.

### Static demo deployment

The Vite build defaults to the fully standalone demo and can be hosted as static files. Deploy from the repository root with the committed `vercel.json` or `netlify.toml`; both build `@stockverse/web-3d`, publish `apps/web-3d/dist`, and route SPA paths to `index.html`. GitHub Pages deployment is configured in `.github/workflows/deploy-demo.yml` and publishes the app under the repository path. Set `VITE_DEMO_MODE=true` in the hosting environment (already the build default). For a path-prefixed host, such as GitHub Pages, set `VITE_BASE_PATH=/StockVerse/` before building; the same setting can be used with any static host. The build runs a gzip budget check and fails at 400 KiB for initial JS (lazy 3D/map chunks are excluded).

### 60-second walkthrough media

Use the [walkthrough storyboard](docs/media/phase-8-walkthrough.svg) as the six-shot capture guide: 0–10s open the 3D store; 10–20s switch to Network and show OSM attribution; 20–30s fly into North Market; 30–40s choose a SKU and inspect its forecast; 40–50s select Operator, create replenishment and watch the truck timeline; 50–60s start Story tour and finish at the dock. The storyboard is a capture plan rather than a recorded video.

The detailed phase sections below describe the implemented demo and live services through Phase 9.

## Local development

- Web: `pnpm install`, then `pnpm --filter @stockverse/web-3d dev` (opens the 3D store in demo mode)
- Python services: install each service's `pyproject.toml` dependencies, then run `uvicorn app.main:app --reload` from its service directory.
- Inventory: `cd services/inventory && mvn spring-boot:run`
- Infrastructure: `docker compose -f infra/docker-compose.yml up`

Copy `.env.example` to `.env` to customize local settings. Do not commit `.env`.

## Checks

The web checks are `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` from `apps/web-3d`. Python service checks are `pytest`, `pyright`, and `ruff check`. Inventory uses `mvn -B verify` with Java 21.

## Phase 1: 3D store demo

The frontend defaults to `VITE_DEMO_MODE=true`; demo mode uses a seeded client-side dataset and makes no backend or external map requests. Set `VITE_DEMO_MODE=false` to use live services. The demo contains three stores, a distribution hub, 80 retail SKUs, and 60 days of generated sales history. Its simulator advances one day per tick and records sales, stockouts, replenishment orders, delivery arrivals, and manual stock adjustments.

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

The service exposes `GET /v1/stores/{id}/stock`, reservation create/commit/release endpoints, TPOP suggestions at `GET /v1/replenishment/suggestions?storeId=...`, replenishment order create/receive endpoints, and `GET /health`. Receiving a created order atomically increments on-hand stock and transitions it exactly once. Reservations use one conditional stock update and accept an idempotency key in the request or `Idempotency-Key` header. TPOP safety stock uses z = 1.65 (a one-sided 95% service level). Controllers return DTOs; JPA entities stay internal. `packages/contracts/inventory.openapi.yaml` is the API source of truth, and a test checks route and DTO field drift.

Inventory verification is `mvn -B verify` from `services/inventory`; it runs Flyway, Testcontainers PostgreSQL integration, contract drift, idempotency, TPOP, and 50-way reservation concurrency checks. The workflow provisions Temurin Java 21 and runs this command.

### Phase 4 inventory dependencies

- Spring Data JPA maps reservation and replenishment records.
- Flyway manages PostgreSQL schema and deterministic seed migrations.
- PostgreSQL JDBC supplies the production database driver and atomic conditional updates.
- Spring validation checks API DTO input constraints.
- Testcontainers JUnit and PostgreSQL start an isolated real database for migration, idempotency, TPOP, and concurrency tests.
- SnakeYAML loads runtime YAML configuration and reads the OpenAPI contract in the drift test.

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

## Routing service (Phase 6)

From `services/routing`, install with `python -m pip install -e '.[dev]'`, run with `uvicorn app.main:app --reload`, and verify with `pytest`, `pyright`, and `ruff check`. Without `ROUTING_OSRM_URL`, the service uses a deterministic great-circle fallback for offline development. Tests inject this fixture directly and never start Docker or download map data.

Endpoints:

- `GET /health` reports service health.
- `POST /v1/matrix` accepts WGS84 `coords` as `[longitude, latitude]` pairs and returns row-major travel `durations` in seconds and `distances` in meters. Results are cached by coordinate hash.
- `POST /v1/plan` accepts a depot, vehicles with integer capacity and shift windows, and jobs with demand and optional delivery windows. `shift`/`window` values are minutes after midnight. The response gives ordered stops, a GeoJSON LineString, service-start ETAs in minutes after midnight, and `totalKm`. `maxRuntimeMs` is capped at 500 ms; infeasible plans return 422 and solver timeouts return 504.

### OSRM MLD setup

Choose a small city/district `.osm.pbf` extract and place it at `infra/osrm-data/region.osm.pbf`. Then run `powershell -ExecutionPolicy Bypass -File infra/osrm/prepare.ps1` to create the OSRM graph with `osrm-extract`, `osrm-partition`, and `osrm-customize`. Start OSRM with `docker compose -f infra/docker-compose.yml --profile road-data up osrm`; set `ROUTING_OSRM_URL=http://osrm:5000` for the routing container to use it. Extracts and generated OSRM files are ignored by Git. CI uses the checked-in small JSON fixture and never downloads OSM data.

The routing wrapper calls only OSRM `/table` and `/route`; PyVRP assigns vehicles and sequences stops. It never uses `/trip` as a multi-vehicle solver. Set `ROUTING_OSRM_FALLBACK=false` to return 503 when the configured OSRM endpoint is unavailable instead of using the deterministic approximation.

### Phase 6 routing dependencies

- PyVRP (`pyvrp`, MIT) solves capacity, shift, and time-window constrained routes ([license](https://github.com/PyVRP/PyVRP/blob/main/LICENSE.md)).
- HTTPX (`httpx`, BSD-3-Clause) calls OSRM `/table` and `/route` with a bounded timeout and an injectable client boundary ([license](https://github.com/encode/httpx/blob/master/LICENSE.md)).
- PyYAML (MIT) is a development dependency used to compare implemented API routes and Pydantic schemas against the OpenAPI contract ([license](https://github.com/yaml/pyyaml/blob/main/LICENSE)).

## Live integration (Phase 7)

Demo mode remains the default for local `pnpm --filter @stockverse/web-3d dev`; it loads seeded data and makes no backend requests. To run the integrated services, copy `.env.example` to an untracked `.env` if you need custom ports, then run `docker compose -f infra/docker-compose.yml up --build --wait`. The web app is served at `http://localhost:4173` (or `WEB_PORT`). `WEB_DEMO_MODE=false` builds the Compose web image in live mode; set it to `true` for a backend-free demo image.

The browser calls same-origin `/api/forecasting`, `/api/inventory`, and `/api/routing`. Vite proxies these paths during local development; the Compose Nginx gateway proxies to internal service DNS names. This avoids browser CORS configuration and keeps service URLs and credentials out of client bundles. Inventory waits for PostgreSQL health and applies the Flyway schema and tiny stock seed before becoming healthy. Forecasting includes `infra/seed/forecasting_seed.csv` in its image. Routing uses the deterministic fallback by default; a prepared OSRM graph is optional with `--profile road-data` and `ROUTING_OSRM_URL=http://osrm:5000`.

In live mode, network markers use inventory stock health. Selecting a store opens the 3D shelf view backed by live stock, the 14-day forecast, and TPOP suggestions. The SKU panel can create an atomic reservation or replenishment order. Replenishment orders are sent to the routing planner; the returned GeoJSON route drives a truck marker, and arrival calls the inventory receive endpoint to add the order quantity to on-hand stock exactly once.

Generated TypeScript contracts live in `apps/web-3d/src/api/generated/`. Run `pnpm --filter @stockverse/web-3d api:generate` after changing an OpenAPI file and `pnpm --filter @stockverse/web-3d api:check` to verify there is no generated-client drift. `pnpm --filter @stockverse/web-3d test:e2e:live` runs the live Playwright scenario against an already healthy Compose stack; CI starts that stack before running it.

### Phase 7 web dependencies

- `@tanstack/react-query` caches live service queries and coordinates mutation invalidation.
- `openapi-fetch` provides typed fetch clients for generated service paths.
- `openapi-typescript` (development dependency) generates API types from the OpenAPI contracts and powers the drift check.
- Nginx serves the SPA and acts as the same-origin Compose API gateway; it adds no browser dependency.
