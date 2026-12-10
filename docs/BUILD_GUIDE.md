# StockVerse — 3D AI Supply Chain & Inventory Platform
### Codex Build Guide (give this file to Codex; save as `docs/BUILD_GUIDE.md` and reference it from `AGENTS.md`)

---

## 0. How to use this document

1. Create an empty Git repo, put this file at `docs/BUILD_GUIDE.md`.
2. Copy Section 3 into root `AGENTS.md`, and Section 12 into `.agents/skills/*/SKILL.md` files (verify the current skills folder path in the Codex docs; it has changed between versions).
3. Work **one phase at a time** (Section 11). Each phase has a prompt, acceptance criteria and a verification command list. Do not start the next phase until the current one passes.
4. One feature branch or Git worktree per phase. Humans merge PRs.

**Rule for Codex:** never claim a check passed without running it and reporting the real output.

---

## 1. Product vision

**StockVerse** is a 3D control tower for retail supply chains. The main experience is a **stylized 3D store you can explore**: shelves full of products that visibly empty out as demand rises, glow when stock is at risk, and get restocked by delivery trucks that arrive at the dock on routes planned by an optimizer.

It answers four questions:

| Question | Subsystem | What the user sees |
|---|---|---|
| What will sell? | Forecasting | Demand heat on shelves, forecast chart per SKU |
| What do we restock and when? | Inventory + replenishment | Shelves marked "will run out in 2 days", auto-generated replenishment orders |
| How do we deliver it? | Routing | Animated trucks on a map, route list with ETAs |
| How do we see it all? | 3D frontend | Network map, 3D store, 3D warehouse, 3D truck loading |

**Design goal:** it must look like a polished game-style dashboard, not a boring admin panel. A recruiter or client should say "wow" in the first 5 seconds.

---

## 2. Scope (MVP vs later)

**MVP (must ship):**
- 3D store scene with procedural shelves, products, stock colors, click-to-inspect
- Network map (MapLibre) with hubs, stores, routes
- Forecasting service (LightGBM baseline) on a public dataset
- Inventory service with atomic reservations and replenishment suggestions
- Routing service (OSRM matrix + PyVRP) for one region
- **Demo mode**: frontend runs fully on seeded mock data with no backend

**Later (do not build unless asked):** 3D warehouse racks, 3D truck bin-packing, Chronos-2 zero-shot, multi-agent automation, auth/multi-tenant.

---

## 3. Root `AGENTS.md` (copy this into the repo root)

```markdown
# AGENTS.md — StockVerse

## Project
3D AI supply chain platform. Read docs/BUILD_GUIDE.md before any large task.

## Layout
- apps/web-3d            React + Vite + TypeScript + React Three Fiber + MapLibre
- services/forecasting   Python 3.11, FastAPI, statsforecast, mlforecast, LightGBM
- services/inventory     Java 21, Spring Boot 3, PostgreSQL, Flyway
- services/routing       Python 3.11, FastAPI, OSRM (Docker), PyVRP
- packages/contracts     OpenAPI specs + shared JSON schemas (source of truth for APIs)
- infra/                 docker-compose, seed data, CI

## Rules
- Use `rg` / `rg --files` for search.
- One scoped task per branch/worktree. Never commit to main.
- API shapes live in packages/contracts. Change the contract first, then code.
- Never commit secrets. Use .env (gitignored) and .env.example.
- Do not add dependencies without stating why in the PR description.
- Never use models/weights with non-commercial licenses (e.g. TimesFM). Verify any model license before adding it.
- Frontend must always work in DEMO MODE (VITE_DEMO_MODE=true) with zero backend.
- For any new service or cross-service change, write a prose ExecPlan in .agent/PLANS.md first.

## Verification before every PR (run and report real output)
- web-3d:      pnpm lint && pnpm typecheck && pnpm test && pnpm build
- forecasting: pytest && pyright (or mypy) && ruff check
- inventory:   ./mvnw verify   (includes concurrency tests)
- routing:     pytest && ruff check
- repo:        git diff --check

## Definition of done
Tests added or updated, all checks green, README section updated, no TODOs left without an issue note.
```

---

## 4. Architecture

```
                     ┌──────────────────────────┐
                     │      apps/web-3d         │
                     │ Network map │ 3D Store   │
                     │ Dashboards  │ Truck view │
                     └───────┬──────────────────┘
                             │ REST/JSON (OpenAPI contracts)
        ┌────────────────────┼──────────────────────┐
        ▼                    ▼                      ▼
 services/forecasting  services/inventory     services/routing
 (FastAPI, LightGBM)   (Spring Boot+Postgres) (FastAPI, OSRM, PyVRP)
        │                    ▲                      ▲
        └─ forecasts ────────┘                      │
                             └── replenishment orders ──▶ delivery jobs
```

**Data flow:**
1. Forecasting produces daily demand per SKU per store.
2. Inventory reads forecasts, computes projected stock, creates replenishment orders (TPOP logic).
3. Routing takes the orders, builds an OD matrix via OSRM, and solves vehicle routes with PyVRP.
4. Frontend shows everything, and trucks animate along returned route geometry.

---

## 5. Tech stack (fixed, do not swap without asking)

| Layer | Choice |
|---|---|
| Frontend | React 18, Vite, TypeScript (strict), pnpm |
| 3D | three, @react-three/fiber, @react-three/drei, @react-three/postprocessing, @react-spring/three (or gsap) |
| State | zustand |
| Data fetching | TanStack Query |
| Map | MapLibre GL JS |
| UI | Tailwind CSS + a small custom component set (glassmorphism panels) |
| Charts | Recharts or visx |
| Forecasting | Python, FastAPI, pandas, statsforecast, mlforecast, LightGBM |
| Inventory | Java 21, Spring Boot 3, Spring Data JPA, PostgreSQL 16, Flyway, Testcontainers |
| Routing | OSRM (Docker, MLD), PyVRP, FastAPI |
| Infra | Docker Compose, GitHub Actions |

Chronos-2 is optional later. Verify its license on the model card before use.

---

## 6. The 3D store (the star of the project)

### 6.1 Art direction
- **Style:** clean low-poly / soft "toy diorama" look. Rounded boxes, pastel store colors, strong soft shadows.
- **No external 3D assets required.** Everything is built procedurally from primitives so Codex can generate it and the repo stays small. (glTF models can be added later.)
- **Lighting:** one warm directional light with soft shadows, hemisphere light, subtle bloom on alert glows, optional day/night toggle.
- **Camera:** default orbit camera with smooth damping; a "tour" button that flies the camera through aisles; optional first-person walk mode (WASD) as a stretch goal.
- **Palette (stock health):**
  - Healthy: `#3DDC97` (green)
  - Low: `#FFC857` (amber)
  - Critical / will stock out: `#FF5A5F` (red, pulsing emissive glow)
  - Overstock: `#4EA8DE` (blue)

### 6.2 Scene contents
- Floor with aisle markings, outer walls cut away (dollhouse view), entrance, checkout counters, a back-of-store **loading dock**.
- **Shelf units** arranged in aisles. Each shelf has rows of products.
- **Products** are boxes/cans/bottles rendered with `InstancedMesh`. One instanced mesh per product shape, per-instance color and scale.
- **Shelf fill level**: number of visible instances per shelf slot = current stock / capacity. Empty slots show a faint outline and a red price tag.
- **Customers (optional, cheap):** simple capsule shoppers walking aisles, density tied to demand level.
- **Delivery truck** pulls up to the dock when a replenishment arrives; boxes animate from the truck to the shelves (stock number counts up).
- **Floating labels** (drei `Html` or `Billboard`) for aisle names and critical alerts.

### 6.3 Interactions
- Hover shelf: outline highlight + tooltip (SKU, stock, days of cover).
- Click shelf: side panel opens with SKU details, 14-day forecast chart, stock history, "Create replenishment" button.
- Top bar filters: category, "show only at-risk", store selector.
- **Time slider:** scrub through simulated days; shelves visibly fill and empty. Play/pause with speed control.
- **Heatmap toggle:** floor and shelves colored by forecast demand intensity.
- Mode tabs: **Network** (map) → **Store** (3D) → **Warehouse** (3D racks, later) → **Truck** (bin packing, later).

### 6.4 Performance budget
- 60 FPS on a mid-range laptop, 30 FPS on a phone.
- Max ~150 draw calls. Use `InstancedMesh`, shared geometries/materials, no per-product `<mesh>` components.
- Target under 3000 instanced products per store view; use LOD or merge distant aisles beyond that.
- Use `frameloop="demand"` when nothing is animating. Cap DPR at 2.
- Lazy-load the 3D scene and map as separate chunks. Initial JS under 400 KB gzip excluding three.
- Provide a "Low quality" toggle (no shadows/bloom/customers).

### 6.5 Suggested frontend structure
```
apps/web-3d/src/
  app/            routing, layout, providers
  modes/
    network/      MapLibre view, store/hub markers, route layers
    store/        3D store scene
      Scene.tsx, Floor.tsx, ShelfUnit.tsx, ProductInstances.tsx,
      Dock.tsx, Truck.tsx, Customers.tsx, CameraRig.tsx, Effects.tsx
    warehouse/    (later)
  ui/             panels, top bar, time slider, legend, charts
  state/          zustand stores (selection, time, filters, quality)
  api/            typed clients generated from packages/contracts
  demo/           seeded mock data + simulator (no backend needed)
  lib/            color scales, layout math, formatters
```

### 6.6 Demo mode (critical)
`VITE_DEMO_MODE=true` loads `src/demo/seed.ts` (3 stores, 1 hub, ~80 SKUs, 60 days of fake-but-plausible sales with weekly seasonality and a promo spike) and a client-side simulator that advances days, depletes stock, triggers replenishment, and moves trucks. The whole app must be demo-able from a static host (Vercel/Netlify/GitHub Pages) with no servers. This is also your portfolio link.

---

## 7. API contracts (put OpenAPI files in `packages/contracts`)

**Forecasting** (`services/forecasting`)
- `POST /v1/forecast` → body `{ series:[{unique_id, ds, y}], horizon, covariates? }` → `{ forecasts:[{unique_id, ds, yhat, yhat_lo, yhat_hi}] }`
- `GET /v1/forecast/{storeId}/{sku}?horizon=14`
- `GET /v1/metrics` → backtest error (MAE, RMSE, sMAPE) per model

**Inventory** (`services/inventory`)
- `GET /v1/stores/{id}/stock` → per SKU `{onHand, reserved, available, daysOfCover, status}`
- `POST /v1/reservations` `{storeId, sku, qty, idempotencyKey}` → 201 or 409 (insufficient)
- `POST /v1/reservations/{id}/commit` and `/release`
- `GET /v1/replenishment/suggestions?storeId=` → TPOP-based orders
- `POST /v1/replenishment/orders` → creates order, emits delivery job

**Routing** (`services/routing`)
- `POST /v1/matrix` `{coords:[[lon,lat],...]}` → durations/distances
- `POST /v1/plan` `{depot, vehicles:[{id,capacity,shift}], jobs:[{id,loc,demand,window?}]}` → `{routes:[{vehicleId, stops:[...], geometry, etaPerStop, totalKm}]}`

Contract rule: change the OpenAPI file first, regenerate typed clients, then implement.

---

## 8. Core algorithms (explain these in code comments)

**Forecasting tiers (build in order):**
1. Naive seasonal and `statsforecast` AutoETS as the accuracy floor
2. `mlforecast` + LightGBM: lags 7/14/28, `RollingMean(7)`, dayofweek, month, promo flag
3. (Later) Chronos-2 zero-shot, only after license verification

Data format: long table `unique_id, ds, y`. Validate there are no timestamp gaps before modeling. Backtest with time-based splits only (no random splits). A model is only "promoted" if it beats the baseline on held-out data.

**Replenishment (TPOP):** for each SKU-location, project stock forward day by day using forecast demand and scheduled receipts. Place an order so it arrives when projected available stock would fall below safety stock, offset by supplier lead time. Safety stock = z × forecast error std × √lead time (document the service-level assumption).

**Atomic reservation:** use a single SQL statement such as
`UPDATE stock SET reserved = reserved + :qty WHERE sku=:sku AND store=:s AND on_hand - reserved >= :qty`
and treat 0 rows updated as "insufficient". Add idempotency keys. Prove it with a concurrency test: 50 parallel requests for the last 1 unit, exactly 1 succeeds.

**Routing:** OSRM `table` service for the OD matrix, PyVRP for capacity and time-window routing. Do not use OSRM's `trip` endpoint as a multi-vehicle solver. Return route geometry via OSRM `route` for drawing on the map.

---

## 9. Datasets
- Primary: **Rossmann Store Sales** or **M5 Forecasting** (public retail datasets) for realistic demand history.
- Map region: one small OSM extract (a single city or district `.osm.pbf`) so OSRM preprocessing stays fast.
- Always keep a tiny generated dataset in `infra/seed/` so CI never downloads big files.
- Respect OSM attribution (ODbL) in the UI footer.

---

## 10. Quality gates
- **Frontend:** ESLint, `tsc --noEmit`, Vitest unit tests (color scales, layout math, simulator), Playwright smoke test (app loads in demo mode, canvas renders, clicking a shelf opens the panel), production build succeeds.
- **Forecasting:** pytest with schema validation, gap detection test, backtest regression test (model must beat naive baseline on seed data).
- **Inventory:** Testcontainers + concurrency test, idempotency test, migration test.
- **Routing:** golden-file tests for a tiny fixed problem, capacity constraint test, timeout/fallback test.
- **CI:** GitHub Actions running all of the above on PR. Humans approve merges.

---

## 11. Build phases (paste the prompt into Codex one at a time)

### Phase 0 — Repo scaffold
**Prompt:**
> Read docs/BUILD_GUIDE.md. Scaffold the monorepo exactly as in Section 3 and 6.5: pnpm workspace for apps/web-3d, empty service folders with minimal hello-world health endpoints, packages/contracts with placeholder OpenAPI files, infra/docker-compose.yml (postgres, osrm placeholder), root AGENTS.md from Section 3, .env.example, .gitignore, and a GitHub Actions workflow running each service's checks. Do not implement features yet.

**Done when:** every service starts, `docker compose up` works, CI is green on an empty PR.

### Phase 1 — 3D store in demo mode (do this first, it is the showpiece)
**Prompt:**
> Using the `r3f-store-scene` and `stock-simulator` skills, build the 3D store per Section 6 in apps/web-3d with VITE_DEMO_MODE only. Include: procedural floor/walls/shelves, InstancedMesh products with per-instance stock colors, orbit camera, hover and click on shelves with a side panel, time slider with play/pause, heatmap toggle, low-quality toggle, and a seeded simulator (Section 6.6). Follow the performance budget in 6.4. Add Vitest tests for the simulator and color logic, plus a Playwright smoke test. Do not call any backend.

**Done when:** `pnpm dev` shows a good-looking explorable store, scrubbing time visibly changes shelf fill, 60 FPS on a laptop, all frontend checks pass.

### Phase 2 — Delivery trucks and the dock
**Prompt:**
> Add the loading dock and an animated delivery truck to the store scene. When the simulator creates a replenishment order, a truck drives in, boxes transfer to shelves, and the stock counter animates. Add a small order timeline UI. Keep draw calls within budget.

### Phase 3 — Network map mode
**Prompt:**
> Using the `maplibre-network-view` skill, add the Network mode: MapLibre map with a hub and store markers colored by aggregate stock health, route lines for demo routes, truck markers animated along them, and a click-through that switches to the 3D store of the selected store with a camera fly-in transition.

### Phase 4 — Inventory service
**Prompt:**
> Using the `spring-inventory-service` skill, implement services/inventory per Sections 7 and 8: Flyway schema, stock, reservations with idempotency, atomic reservation SQL, replenishment suggestions (TPOP), and OpenAPI that matches packages/contracts. Include Testcontainers tests and the 50-parallel-requests concurrency test.

### Phase 5 — Forecasting service
**Prompt:**
> Using the `forecasting-pipeline` skill, implement services/forecasting: dataset adapter for the chosen public dataset (and the tiny seed dataset), long-format validation, naive + statsforecast baselines, mlforecast LightGBM model, time-based backtest with metrics endpoint, and the forecast endpoints from Section 7. A model must beat the naive baseline on seed data to pass tests.

### Phase 6 — Routing service
**Prompt:**
> Using the `routing-vrp` skill, implement services/routing: docker setup that preprocesses a small OSM extract for OSRM (MLD), a FastAPI wrapper for the table and route services, and a PyVRP planning endpoint with capacity and time windows. Add golden tests on a tiny fixed problem.

### Phase 7 — Integrate (replace demo data with live services)
**Prompt:**
> Wire apps/web-3d to the real services through typed clients generated from packages/contracts. Keep demo mode working behind the env flag. Forecast overlays, stock status, replenishment orders and routes should now come from the services. Add an end-to-end Playwright test against docker compose.

### Phase 8 — Polish and ship
Loading screen, onboarding tooltip tour, guided "story" camera path, sound off by default, accessibility pass (keyboard focus, color-blind friendly icons alongside colors), README with GIF/video demo, deploy demo mode to Vercel/Netlify, record a 60-second walkthrough.

### Later (only if requested)
3D warehouse racks, 3D truck bin-packing, Chronos-2, agent automation.

---

## 12. Codex skills (create these as `SKILL.md` files)

Each skill is a folder with a `SKILL.md` containing YAML frontmatter (`name`, `description`) and instructions. Keep each under ~150 lines.

### `r3f-store-scene/SKILL.md`
```markdown
---
name: r3f-store-scene
description: Build and modify the procedural 3D retail store scene with React Three Fiber, using InstancedMesh and the project's art direction and performance budget.
---
## When to use
Any change under apps/web-3d/src/modes/store.

## Rules
- Use InstancedMesh for products; never one <mesh> per product.
- Share geometries and materials via useMemo; dispose on unmount.
- Per-instance color via instanceColor; update with needsUpdate only when stock changes.
- Palette: healthy #3DDC97, low #FFC857, critical #FF5A5F (emissive pulse), overstock #4EA8DE.
- Use drei: OrbitControls (damping), Environment/Lightformer, ContactShadows, Html for labels, Outlines for hover.
- Postprocessing: bloom only on critical glow; respect Low Quality toggle.
- frameloop="demand" unless animating; invalidate() on state change.
- Keep draw calls under 150; check with r3f-perf in dev.

## Verify
pnpm typecheck && pnpm test && pnpm build, then open the dev server and confirm the scene renders and hover/click work.
```

### `stock-simulator/SKILL.md`
```markdown
---
name: stock-simulator
description: Maintain the deterministic client-side demo simulator that produces sales, stock depletion, replenishment orders and truck events.
---
- Pure functions, seeded RNG (no Math.random), fully unit-tested.
- Demand = base level × weekly seasonality × promo multiplier × noise.
- Each tick = 1 day; emit events: sale, stockout, replenishment_created, truck_arrived.
- Same input seed must produce identical output (tests assert this).
- Types shared with API contracts so swapping in real data needs no UI change.
```

### `maplibre-network-view/SKILL.md`
```markdown
---
name: maplibre-network-view
description: Implement the MapLibre network map showing hubs, stores, routes and animated trucks.
---
- Use a free tile style or a locally configured style; no API keys committed.
- Markers colored by aggregate stock health; route lines as GeoJSON line layers.
- Animate trucks by interpolating along route geometry with requestAnimationFrame.
- Keep OSM attribution visible.
- Selecting a store triggers a camera fly-in then switches app mode to Store.
```

### `spring-inventory-service/SKILL.md`
```markdown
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
```

### `forecasting-pipeline/SKILL.md`
```markdown
---
name: forecasting-pipeline
description: Build and evaluate the demand forecasting service with baselines, LightGBM and time-based backtests.
---
- Input must be long format: unique_id, ds, y. Reject or fill gaps explicitly; never silently.
- Models in order: naive seasonal, statsforecast AutoETS, mlforecast LightGBM (lags 7/14/28, RollingMean 7, dayofweek, month, promo).
- Backtest with time-based cross-validation only.
- A new model is only exposed if it beats the naive baseline on held-out data.
- Return prediction intervals (quantile models) where possible.
- Check any pretrained model license before adding it; no non-commercial licenses.
```

### `routing-vrp/SKILL.md`
```markdown
---
name: routing-vrp
description: Build the routing service using OSRM for OD matrices and PyVRP for vehicle routing.
---
- OSRM runs in Docker with MLD on a small OSM extract; wrapper calls /table and /route.
- OSRM /trip is not a multi-vehicle solver; do not use it as one.
- PyVRP handles capacity, shift and time windows; set a max runtime per request.
- Return per-stop ETAs, total distance, and route geometry for the map.
- Golden-file tests on a tiny fixed problem; test infeasible input returns a clear error.
- Cache matrices by coordinate hash.
```

### `verify-before-pr/SKILL.md`
```markdown
---
name: verify-before-pr
description: Run all relevant checks for the changed service and report exact outputs before declaring work complete.
---
1. Identify which services changed (git diff --name-only).
2. Run each service's check commands from AGENTS.md.
3. Run git diff --check.
4. Paste the real command output summary in the PR description.
5. If anything fails, fix it; never claim success without a passing run.
```

---

## 13. Skills the human (you) should know
- **TypeScript + React** basics, and how R3F components map to Three.js objects
- **Three.js concepts:** geometry, material, lights, InstancedMesh, raycasting
- **Git worktrees** and PR review
- **Docker Compose**
- **SQL transactions and concurrency** (you already use Spring Boot + PostgreSQL)
- **Reading forecasting metrics:** MAE, RMSE, sMAPE, and why baselines matter
- **Reviewing diffs critically.** Codex is fast but can be confidently wrong.

---

## 14. Risks and how to handle them
| Risk | Mitigation |
|---|---|
| Scope too large | Phases 0-3 alone are a complete portfolio demo; stop there if time runs out |
| 3D performance drops | Enforce draw-call budget, Low Quality toggle, r3f-perf checks |
| Codex drifts from the contract | Contract-first rule, CI drift checks |
| Skipped checks | Deterministic CI gates; AGENTS.md is guidance, not enforcement |
| Big dataset downloads break CI | Tiny seed data in repo |
| License issues | Verify every model/data license; keep OSM attribution |

---

## 15. Definition of "complete"
- Demo mode deployed at a public URL, smooth and good-looking
- 3D store with live stock simulation, trucks, heatmap, time slider
- Network map with routes
- Real services behind the same UI via docker compose
- All CI checks green, README with demo video and architecture diagram
- Concurrency test proves no overselling; forecast beats baseline on held-out data