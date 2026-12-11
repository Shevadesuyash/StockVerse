# StockVerse

StockVerse is a 3D AI supply chain platform. The repository contains the Phase 0 service scaffold and the Phase 1–3 client-side demo, including the 3D store, delivery dock, and network view. Backend services still expose health endpoints only.

## Local development

- Web: `pnpm install`, then `pnpm --filter @stockverse/web-3d dev` (opens the 3D store in demo mode)
- Python services: install each service's `pyproject.toml` dependencies, then run `uvicorn app.main:app --reload` from its service directory.
- Inventory: `cd services/inventory && mvn spring-boot:run`
- Infrastructure: `docker compose -f infra/docker-compose.yml up`

Copy `.env.example` to `.env` to customize local settings. Do not commit `.env`.

## Checks

The web checks are `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` from `apps/web-3d`. Python service checks are `pytest`, `pyright`, and `ruff check`. Inventory uses `mvn verify`.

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
