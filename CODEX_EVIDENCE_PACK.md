# StockVerse — Codex Evidence Pack

Submission: GeeksforGeeks × OpenAI **Build with Codex: One-Month Challenge**.

Evidence snapshot: latest fetched main merge commit `7096f88c8c83b7a187589e4bb035de40cf05d33e`. Fresh Pages browser verification is recorded in Section 5. This document distinguishes implemented code, historical local verification, and public CI results. `not logged` means the available evidence does not establish the claim. Private prompts, reasoning traces, credentials, emails, and unrelated workspace data are excluded.

## 1. Executive Summary

**Problem.** Retail teams need to understand likely demand, impending stockouts, replenishment timing, and delivery routes together. Separate numeric dashboards make those relationships difficult to see.

**Solution.** StockVerse combines an interactive low-poly 3D store, an offline-safe network map, deterministic stock simulation, and optional live forecasting, inventory, and routing services. Shelves empty and refill, stock health is visible, and deliveries connect the network map to the loading dock.

| Item | Evidence / qualification |
|---|---|
| Live demo | [StockVerse on GitHub Pages](https://shevadesuyash.github.io/StockVerse/). User-reported browser verification: 0 console errors, 0 HTTP 4xx/5xx responses, WEST HUB + three store markers + routes, and Admin SKU-001 stock adjustment 14 → 13. Exact historical observation timestamp: `not logged`. |
| Repository | [Shevadesuyash/StockVerse](https://github.com/Shevadesuyash/StockVerse) |
| Solo build confirmation | `git shortlog -sn origin/main` reports 19 commits under Suyash and one under Suyash Dilip Shevade. Two author labels alone do not independently establish sole human participation. |
| First application commit | `5289aa999679e7fff18ebfbb90c6a49d962298cb`, author date `2026-12-10T21:59:42+05:30` |
| Latest application commit | `7096f88c8c83b7a187589e4bb035de40cf05d33e`, Git author/committer date `2026-12-26T11:08:03+05:30`, PR #1 merge |
| Eligibility evidence | Git dates span December 10–26, 2026. The user confirms that the workshop date places this span within the one-month window. Exact workshop date and independent organizer confirmation are `not logged` in the available record. |
| Delivered scope | Phases 0–9 are present; Phase 9 was merged through [PR #1](https://github.com/Shevadesuyash/StockVerse/pull/1). |
| Release status | PR head CI: 6/6 successful jobs, including live-compose-e2e. Main CI and Pages deployment also succeeded. See Section 5 for exact run links. |

```mermaid
flowchart LR
  User[User] --> Web[React / Vite UI]
  Web --> Store[React Three Fiber / Three.js store]
  Web --> Map[MapLibre network map]
  Web -->|demo mode| Sim[Seeded local simulator]
  Web -->|live mode: same-origin /api| Gateway[Nginx gateway]
  Gateway --> Forecast[FastAPI: AutoETS / LightGBM]
  Gateway --> Inventory[Spring Boot: inventory / reservations / TPOP]
  Gateway --> Routing[FastAPI: PyVRP]
  Inventory --> DB[(PostgreSQL / Flyway)]
  Routing --> OSRM[OSRM table / route, optional MLD road data]
  Routing --> Fallback[Deterministic offline fallback]
  Contracts[OpenAPI contracts] -. generated types .-> Web
  Contracts -. conformance tests .-> Forecast
  Contracts -. drift tests .-> Inventory
  Contracts -. conformance tests .-> Routing
```

## 2. All 8 Lifecycle Stages

### Stage 1: Understand

[BUILD_GUIDE.md](docs/BUILD_GUIDE.md), introduced in [5289aa9](https://github.com/Shevadesuyash/StockVerse/commit/5289aa999679e7fff18ebfbb90c6a49d962298cb), frames four questions: what will sell, what to replenish, how to deliver, and how to visualize it. Section 2 separates MVP from later warehouse/truck-loading work; Sections 6, 9, 10, and 14 set rendering budgets, tiny seed datasets, quality gates, and risks. [AGENTS.md](AGENTS.md) translates constraints into repository instructions: contract first, no secrets, one scoped branch, deterministic standalone demo, and real verification output.

Evidence strength: the framing and constraints are committed artifacts. Customer interviews, commercial adoption, and measured business savings are `not logged`.

### Stage 2: Plan

[.agent/PLANS.md](.agent/PLANS.md) contains scaffold and Phase 1–9 ExecPlans, including implementation sequences and acceptance criteria. The Phase 7 plan specifies same-origin gateway paths, internal service URLs, generated clients, health-based startup order, and seed loading.

API sources of truth: [inventory](packages/contracts/inventory.openapi.yaml), [forecasting](packages/contracts/forecasting.openapi.yaml), and [routing](packages/contracts/routing.openapi.yaml). Their implementation commits are `fc66c82`, `360fd28`, and `64a1b3e`; integration updates are in `3260db5`. Plans prescribe contract-first editing, and the retained work conversation requests it explicitly. Git alone records final snapshots and cannot prove the order of edits inside a commit.

### Stage 3: Build

The branch names below are actual local refs, not invented `feat/phase-N` aliases. Commit links expose complete file diffs; the file column highlights primary artifacts.

| Phase / actual branch | Commit(s) | Main files and implemented behavior |
|---|---|---|
| 0 — `feat/phase-0-repo-scaffold` | [5289aa9](https://github.com/Shevadesuyash/StockVerse/commit/5289aa9) | [pnpm workspace](pnpm-workspace.yaml), service health scaffolds, contracts, [Compose](infra/docker-compose.yml), CI, environment template and ignore rules |
| 1 — `feat/phase-1-3d-store` | Integrated `0176a12`; local branch tip `b0f7eae` | [seed](apps/web-3d/src/demo/seed.ts), [simulator](apps/web-3d/src/demo/simulator.ts), [ProductInstances](apps/web-3d/src/modes/store/ProductInstances.tsx): seeded PRNG, 80 SKUs, three stores and one hub, daily sales simulation, instanced products |
| 2 — `feat/phase-2-dock-trucks` | `8e3614d`, `aacc36c` | [Dock](apps/web-3d/src/modes/store/Dock.tsx), [Truck](apps/web-3d/src/modes/store/Truck.tsx): delivery animation, carton transfer, local order lifecycle |
| 3 — `feat/phase-3-network-map` | `bdaab92`, `270a729` | [NetworkMap](apps/web-3d/src/modes/network/NetworkMap.tsx): real coordinate-bound markers, GeoJSON routes, map-to-store navigation, offline style |
| 4 — `feat/phase-4-inventory-service` | `fc66c82`, `f25ad5b` | [InventoryService](services/inventory/src/main/java/com/stockverse/inventory/InventoryService.java), [ReservationWriter](services/inventory/src/main/java/com/stockverse/inventory/ReservationWriter.java): TPOP and atomic reservations |
| 5 — `feat/phase-5-forecasting` | `360fd28` | [engine](services/forecasting/app/engine.py), [data adapter](services/forecasting/app/data.py), [seed CSV](infra/seed/forecasting_seed.csv): seasonal naive, AutoETS, MLForecast + LightGBM, chronological holdout |
| 6 — `feat/phase-6-routing` | `64a1b3e` | [solver](services/routing/app/solver.py), [OSRM boundary](services/routing/app/osrm.py), [matrix cache](services/routing/app/matrix_cache.py): PyVRP capacity/shifts/windows, bounded solving, cached OD matrices |
| 7 — `feat/phase-7-integration` | `3260db5` | [typed API clients/hooks](apps/web-3d/src/api/), [Compose](infra/docker-compose.yml): live stock/forecast/orders/routes, same-origin gateway, Docker images, live E2E scenario |
| 8 — `feat/phase-8-polish-ship` | `c2521c7`, `9af0834`, `2db64b7` | [UI](apps/web-3d/src/ui/), [deploy workflow](.github/workflows/deploy-demo.yml), static-host configs, loading/onboarding/tour/accessibility, bundle audit, compatibility fixes |
| 9 — `feat/phase-9-admin-controls-hotfix` | `88b38fd`, `96a29f0`, `1b355d9`, `2bc1abb`, `cbdff8e`; merge `7096f88` | Admin controls, deterministic adjustments, atomic stock-adjustment API, runtime fixes and production browser coverage; merged PR #1 |

**Algorithm evidence.** Product rendering uses fixed-capacity `InstancedMesh` buffers rather than one mesh per product; the simulator uses seeded randomness and replays daily stock events. TPOP uses `SERVICE_LEVEL_Z = 1.65` (one-sided 95% assumption) and safety stock proportional to forecast-error standard deviation and square root of lead time. Reservations use the single conditional update `UPDATE stock SET reserved = reserved + ? WHERE sku = ? AND store_id = ? AND on_hand - reserved >= ?`; zero rows becomes a conflict. Forecasting compares seasonal naive, AutoETS, and LightGBM with lags 7/14/28, rolling/calendar/promo features, promotes only a held-out MAE improvement, and derives intervals from held-out residuals. OSRM supplies `/table` and `/route`; PyVRP, not `/trip`, assigns and sequences deliveries.

### Stage 4: Test

Section 5 records exact retained summaries and commands. The verified evidence includes 16 web unit tests, one demo browser scenario, 13 forecasting tests, eight routing tests, and 11 inventory tests with no skips. These are historical runs, not a new full-suite execution for this documentation change.

The [inventory race test](services/inventory/src/test/java/com/stockverse/inventory/InventoryIntegrationTest.java) submits 50 requests through a 50-thread executor against one remaining unit and asserts exactly **one 201**, **49 conflicts**, and database `reserved = 1`. It tests real PostgreSQL through Testcontainers; it is not a production load benchmark or proof of every possible interleaving.

The [demo E2E](apps/web-3d/tests/e2e/demo-store.spec.ts) checks the Store canvas, details panel, replenishment timeline, Network navigation/markers/attribution, and zero unexpected external HTTP requests, console errors, and page errors. Measured peak draw calls were 112 in the retained later run, below 150 for that scenario; universal frame-rate or device coverage is not claimed.

### Stage 5: Review

| Fix commit | Before | After / evidence |
|---|---|---|
| [aacc36c](https://github.com/Shevadesuyash/StockVerse/commit/aacc36c) | Product/shelf buffers depended on filtered lengths; critical pulses consumed idle frames; stock history repeatedly replayed; truck assets and E2E handling needed cleanup | Fixed capacities/count clamping, low-quality pulse gating, single-pass history with regression coverage, shared truck assets, favicon and browser-test fixes |
| [270a729](https://github.com/Shevadesuyash/StockVerse/commit/270a729) | Static screen-position markers detached from map geometry; ambiguous canvas selector; missing Network time controls | MapLibre coordinate-bound markers, readiness after load, simulation controls, specific canvas checks |
| [f25ad5b](https://github.com/Shevadesuyash/StockVerse/commit/f25ad5b) | Docker absence silently skipped integration tests; zero-demand stock edge case; entity lengths and test coverage gaps | No silent skip, finite days-of-cover/critical zero stock, schema-aligned lengths, MockitoBean, stock/order/idempotency coverage |
| [9af0834](https://github.com/Shevadesuyash/StockVerse/commit/9af0834) | CRLF caused generated-type false drift; CI Compose commands omitted file path | Newline-normalized comparison; explicit `-f infra/docker-compose.yml` on startup and shutdown |
| [2db64b7](https://github.com/Shevadesuyash/StockVerse/commit/2db64b7) | Docker client API mismatch, list-valued JsonPath assertion problem, fragile pip downloads | Test `api.version=1.44`, Hamcrest collection assertions, pip upgrade/retries/timeouts; inventory verification passed |
| Same `2db64b7` — important limitation | Idempotency replay comparison exposed nanosecond versus database microsecond timestamp precision | Test compares stable response fields rather than full JSON. This is **not** a production fix proving exact timestamp replay equivalence. |
| Phase 9 / PR #1 | Runtime and integration failures exposed missing YAML runtime dependency, worker MIME type, SKU naming mismatch and onboarding race | Fix chain below; PR #1 merged with 6/6 successful CI jobs. Specific `@codex review` findings remain `not logged`; no bot authorship is inferred. |

These are traceable prompt-driven audits and code fixes. They must not be presented as GitHub Codex review-bot findings without review URLs.

### Phase 9 fix chain and merge

| Exact hash | Git author date (committer dates match) | Subject |
|---|---|---|
| [88b38fdc76099500f779c2d1b0bdc6bf7ba18f16](https://github.com/Shevadesuyash/StockVerse/commit/88b38fdc76099500f779c2d1b0bdc6bf7ba18f16) | 2026-12-25T14:48:21+05:30 | feat: add admin stock adjustments and fix production runtime |
| [96a29f0e7e4c883d38ff4f8eafcd81d6417566b8](https://github.com/Shevadesuyash/StockVerse/commit/96a29f0e7e4c883d38ff4f8eafcd81d6417566b8) | 2026-12-25T17:14:34+05:30 | fix(inventory): include SnakeYAML in runtime jar |
| [1b355d91d5b5331323cf511926174cf96e012f66](https://github.com/Shevadesuyash/StockVerse/commit/1b355d91d5b5331323cf511926174cf96e012f66) | 2026-12-25T17:23:44+05:30 | test(web): wait for live network markers before fly-in |
| [2bc1abb2b82d30d7c5aecd9d65e90741eb22ecd2](https://github.com/Shevadesuyash/StockVerse/commit/2bc1abb2b82d30d7c5aecd9d65e90741eb22ecd2) | 2026-12-25T17:35:03+05:30 | fix(runtime): serve module workers and resolve seeded SKU aliases |
| [cbdff8e04f04dc75ed0207a8daa36f45411ac4c4](https://github.com/Shevadesuyash/StockVerse/commit/cbdff8e04f04dc75ed0207a8daa36f45411ac4c4) | 2026-12-26T11:02:50+05:30 | test(web): wait for onboarding dismissal in live smoke test |
| [7096f88c8c83b7a187589e4bb035de40cf05d33e](https://github.com/Shevadesuyash/StockVerse/commit/7096f88c8c83b7a187589e4bb035de40cf05d33e) | 2026-12-26T11:08:03+05:30 | Merge pull request #1 from Shevadesuyash/feat/phase-9-admin-controls-hotfix |

- `88b38fd`: forecasting `libgomp1` and `FORECASTING_SEED_PATH`; MapLibre `?url` worker import and `setWorkerUrl`; Vite preview E2E; Viewer/Operator/Admin switcher; deterministic demo `ManualAdjustment`; contract-first `POST /v1/stock/adjust`, Flyway `V4__stock_adjustments.sql`, and Testcontainers coverage. Roles are UI capabilities, not authenticated server authorization.
- `96a29f0`: removes SnakeYAML's test-only scope so YAML configuration loads in the packaged inventory runtime.
- `1b355d9`: waits for three live network markers and dispatches the Central Market click.
- `2bc1abb`: Nginx `.mjs` `default_type text/javascript` without overriding inherited MIME types; explicit `SKU-001` → `sku-rice` and `SKU-002` → `sku-milk` fallback aliases, with API regression coverage.
- `cbdff8e`: clicks Skip guide and waits for `.onboarding-scrim` to disappear before interacting.
- `7096f88`: merges PR #1 into main; GitHub's merge-event time is reported separately in Section 5.

### Stage 6: Document

[README.md](README.md) documents local operation, service endpoints, dependency reasons/licenses, demo/live controls, architecture, static deployment and the walkthrough. [AGENTS.md](AGENTS.md), [BUILD_GUIDE.md](docs/BUILD_GUIDE.md), the seven skill files, ExecPlans, and OpenAPI files preserve working instructions and interfaces. Scaffold documentation starts at `5289aa9`; phase commits extend it; `c2521c7` adds release documentation.

[The 60-second walkthrough SVG](docs/media/phase-8-walkthrough.svg) is a **storyboard/capture plan**, not a recorded demo video. A completed walkthrough recording is `not logged`. Some README instructions still omit `-f infra/docker-compose.yml`; use the explicit Compose path shown in Section 6 of this pack.

### Stage 7: Ship

[deploy-demo.yml](.github/workflows/deploy-demo.yml) builds with `VITE_DEMO_MODE=true` and the repository base path, then uploads/deploys GitHub Pages. [Netlify](netlify.toml) and [Vercel](vercel.json) configs are present; successful deployments to those providers are `not logged`.

[PR #1](https://github.com/Shevadesuyash/StockVerse/pull/1) merged into main as `7096f88c8c83b7a187589e4bb035de40cf05d33e`. GitHub reports `merged_at=2026-12-26T05:38:04Z`; this is distinct from the Git commit timestamp. [Pages deployment 51904030471](https://github.com/Shevadesuyash/StockVerse/actions/runs/51904030471) succeeded for that merge. The user reports live browser acceptance at the Pages URL: zero console errors, zero failed HTTP 4xx/5xx responses, working WEST HUB + three stores + route lines, and Admin SKU-001 adjustment 14 → 13. Historical browser observation time and recording: `not logged`.

The [final PR CI](https://github.com/Shevadesuyash/StockVerse/actions/runs/51903510501) passes all six jobs, including live Compose E2E. This supersedes the earlier startup failure, while Pages remains a standalone demo rather than hosted live services.

### Stage 8: Automate

[ci.yml](.github/workflows/ci.yml) defines `web-3d`, `forecasting`, `inventory`, `routing`, `repo`, and `live-compose-e2e` jobs. [generate-api-types.mjs](apps/web-3d/scripts/generate-api-types.mjs) drives `api:generate`/`api:check`; [check-bundle.mjs](apps/web-3d/scripts/check-bundle.mjs) drives the gzip gate. Service contract tests compare implemented routes/schema fields with OpenAPI. These checks catch specific drift; they are not formal proofs of complete semantic equivalence.

Final PR CI is 6/6 green (run 51903510501), including live-compose-e2e; main CI 51904030427 is also successful. Seven repository skills constrain repeatable work; their capability fit is mapped below. GitHub Actions is CI automation used alongside Codex, not itself a Codex model capability.

## 3. Codex Capability Fit Matrix

| Capability / artifact | Location | Why it fit | Observed impact, not estimated savings |
|---|---|---|---|
| Repository instructions | [AGENTS.md](AGENTS.md) | Shared scope, contract, security and verification rules | Phase branches and their delivered commits are documented; service-specific checks and demo constraint are explicit |
| ExecPlans | [.agent/PLANS.md](.agent/PLANS.md) | Decompose cross-service work before implementation | Scaffold plus Phase 1–9 plans; Phase 7 records gateway and startup dependencies |
| 3D skill | [r3f-store-scene](.agents/skills/r3f-store-scene/SKILL.md) | Instancing, shared assets, demand rendering and draw budgets | Retained smoke measurement: 112 peak draw calls |
| Simulation skill | [stock-simulator](.agents/skills/stock-simulator/SKILL.md) | Deterministic events and repeatable fixtures | Seed/replay/lifecycle tests are part of the 16 web tests |
| Map skill | [maplibre-network-view](.agents/skills/maplibre-network-view/SKILL.md) | Offline map, geographic markers, attribution | Coordinate-marker fix `270a729`; zero-external-request browser assertions |
| Inventory skill | [spring-inventory-service](.agents/skills/spring-inventory-service/SKILL.md) | Atomic updates, idempotency and concurrency verification | 11 tests pass without skips, including 1-success/49-conflict race |
| Forecasting skill | [forecasting-pipeline](.agents/skills/forecasting-pipeline/SKILL.md) | Baseline discipline, chronological validation, gap checks | 13 tests pass; promotion is gated by held-out MAE |
| Routing skill | [routing-vrp](.agents/skills/routing-vrp/SKILL.md) | Separate road matrices from constrained VRP solving | Eight tests pass, including fixture/constraint/error cases |
| Verification skill | [verify-before-pr](.agents/skills/verify-before-pr/SKILL.md) | Require executed checks and honest failures | Historical failures and the subsequent successful PR CI gate are disclosed |
| PR review | [PR #1](https://github.com/Shevadesuyash/StockVerse/pull/1) | Review and integration checkpoint | Merged; specific bot-review comments and their impact are `not logged` |
| GitHub Actions | [CI run 51903510501](https://github.com/Shevadesuyash/StockVerse/actions/runs/51903510501) | Repeat checks and deploy static demo | Six successful CI jobs, including live-compose-e2e; main Pages deployment succeeded |

## 4. Model & Reasoning-Effort Discipline Table

Source: original and continuation local Codex session metadata for session `01a260be-8728-75e0-affd-7abbb7935ed8`, recorded session start `2026-12-10T16:17:08.907Z`. Only explicit `turn_context.model` and `turn_context.effort` fields are used. These are runtime identifiers, not inferred public model names. Windows below begin when the recorded model/effort configuration changes; commits are associated by author time, **not** proof that only one configuration contributed to all lines of a commit. Reasons for selecting effort were not recorded.

| Session / Phase (UTC configuration start) | Lifecycle Stage | Model | Reasoning Effort | Why This Effort | Outcome / Tokens | Commit(s) |
|---|---|---|---|---|---|---|
| Build session / Phases 0–2; `2026-12-10T16:17:11.239Z` | Understand, Plan, Build, Test | `gpt-6-luna` | `high` | `not logged` | Scaffold/store/deliveries; per-phase tokens `not logged` | `5289aa9`, `0176a12`, `8e3614d` |
| Phase 2 audit interval; `2026-12-11T06:41:49.755Z` | Review | `gpt-5.6-luna` | `medium` | `not logged` | Configuration observed; per-phase tokens `not logged` | No commit in this interval |
| Phase 2 fix / Phase 3; `2026-12-11T07:02:49.056Z` | Build, Review, Test | `gpt-6-luna` | `medium` | `not logged` | Rendering fixes and map; per-phase tokens `not logged` | `aacc36c`, `bdaab92` |
| Phase 3 audit; `2026-12-11T07:56:51.913Z` | Review, Test | `gpt-5.6-luna` | `medium` | `not logged` | Coordinate marker fix; per-phase tokens `not logged` | `270a729` |
| Phase 4; `2026-12-11T08:21:39.455Z` | Plan, Build, Test | `gpt-6-luna` | `high` | `not logged` | Inventory/TPOP implementation; per-phase tokens `not logged` | `fc66c82` |
| Phase 4 audit; `2026-12-11T08:43:55.356Z` | Review, Test | `gpt-5.6-luna` | `medium` | `not logged` | Edge cases and coverage; per-phase tokens `not logged` | `f25ad5b` |
| Phases 5–8; `2026-12-11T08:55:38.518Z` | Plan, Build, Test, Document, Ship, Automate | `gpt-6-luna` | `high` | `not logged` | Forecasting/routing/live integration/polish; per-phase tokens `not logged` | `360fd28`, `64a1b3e`, `3260db5`, `c2521c7` |
| Phase 8 compatibility fixes; `2026-12-12T07:17:51.232Z` | Review, Test | `gpt-5.6-luna` | `medium` | `not logged` | CI paths, API drift, Docker tests; per-phase tokens `not logged` | `9af0834`, `2db64b7` |
| Evidence-pack turn; `2026-12-24T05:08:10.459Z` | Document, Review | `gpt-6-astra` | `medium` | `not logged` | This pack; completed-turn tokens `not logged` | Documentation working tree |
| Phase 9 implementation; `2026-12-24T05:30:16.938Z` | Plan, Build, Test | `gpt-6-astra` | `medium` | `not logged` | Per-phase tokens `not logged` | `88b38fd` (author-time association) |
| Runtime YAML / marker fixes; `2026-12-25T11:41:13.929Z` | Review, Test | `gpt-6-sol` | `low` | `not logged` | Per-phase tokens `not logged` | `96a29f0`, `1b355d9` (author-time association) |
| MIME / SKU aliases / onboarding; `2026-12-25T12:01:29.975Z` | Review, Test, Ship | `gpt-6-astra` | `low` | `not logged` | Per-phase tokens `not logged` | `2bc1abb`, `cbdff8e` (author-time association) |
| PR #1 merge | Ship | `not logged` | `not logged` | `not logged` | GitHub merge, not attributed to a model | `7096f88` |

**Recorded token counter, with limits.** The last token event in the build-period session before December 13 is timestamped `2026-12-12T09:54:09.715Z`. Its literal cumulative counters are: input `144204301`, cached input `141184768`, output `525991`, reasoning output `265764`, total `144730292`. Cached input and reasoning output are subsets; do not add them again. These unusually large cumulative counters are reproduced as logged, not interpreted as unique prompt content, billed usage, or phase costs. Per-phase accounting, billing, and comparable latency measurements are `not logged`. The private session file is intentionally not published.

**Discipline Summary.** The metadata shows High effort during broad implementation and Medium during several targeted audits/fixes. The continuation session records Low effort during the targeted Phase 9 fixes. Its turn_context fields were read directly; private reasoning and message bodies were not exported. Selection rationale, measured cost/latency savings, and a causal comparison proving High prevented bugs are `not logged`. The fixes demonstrate why careful review mattered, but this evidence cannot honestly quantify savings or attribute correctness to an effort setting alone.

## 5. Complete Commit & Verification Log

### Historical application history through Phase 8 (Phase 9 full hashes in Stage 5)

Rows below preserve the earlier Phase 8 snapshot; the complete Phase 9 fix chain and merge are listed with full hashes in Stage 5. Stats come from `git log --shortstat`; they count changed files and line additions/deletions per commit, not unique code size or productivity.

| Hash | Date | Subject | Files / additions / deletions |
|---|---|---|---|
| [2db64b7](https://github.com/Shevadesuyash/StockVerse/commit/2db64b7) | 2026-12-12 | fix(inventory): support Docker 29 testcontainers | 3 / 18 / 4 |
| [9af0834](https://github.com/Shevadesuyash/StockVerse/commit/9af0834) | 2026-12-12 | fix(ci): normalize generated clients and compose path | 2 / 4 / 3 |
| [c2521c7](https://github.com/Shevadesuyash/StockVerse/commit/c2521c7) | 2026-12-11 | feat(web): polish Phase 8 demo release readiness | 24 / 426 / 40 |
| [3260db5](https://github.com/Shevadesuyash/StockVerse/commit/3260db5) | 2026-12-11 | feat(integration): connect live web to services | 34 / 2057 / 67 |
| [64a1b3e](https://github.com/Shevadesuyash/StockVerse/commit/64a1b3e) | 2026-12-11 | feat(routing): add OSRM and PyVRP delivery planning | 19 / 1117 / 17 |
| [360fd28](https://github.com/Shevadesuyash/StockVerse/commit/360fd28) | 2026-12-11 | feat(forecasting): add contract-first demand forecasts | 14 / 2369 / 15 |
| [f25ad5b](https://github.com/Shevadesuyash/StockVerse/commit/f25ad5b) | 2026-12-11 | fix(inventory): tighten audit coverage and stock status | 6 / 53 / 12 |
| [fc66c82](https://github.com/Shevadesuyash/StockVerse/commit/fc66c82) | 2026-12-11 | feat(inventory): add reservations and TPOP API | 22 / 1004 / 28 |
| [270a729](https://github.com/Shevadesuyash/StockVerse/commit/270a729) | 2026-12-11 | fix(web): bind network markers to map coordinates | 4 / 63 / 24 |
| [bdaab92](https://github.com/Shevadesuyash/StockVerse/commit/bdaab92) | 2026-12-11 | feat(web): add offline network map mode | 13 / 555 / 1 |
| [aacc36c](https://github.com/Shevadesuyash/StockVerse/commit/aacc36c) | 2026-12-11 | fix(web): stabilize phase 2 rendering and smoke tests | 9 / 69 / 39 |
| [8e3614d](https://github.com/Shevadesuyash/StockVerse/commit/8e3614d) | 2026-12-10 | feat(web): animate replenishment deliveries | 16 / 442 / 40 |
| [0176a12](https://github.com/Shevadesuyash/StockVerse/commit/0176a12) | 2026-12-10 | feat(web): build deterministic 3D store demo | 44 / 2859 / 24 |
| [5289aa9](https://github.com/Shevadesuyash/StockVerse/commit/5289aa9) | 2026-12-10 | chore: scaffold StockVerse monorepo (Phase 0) | 42 / 3724 / 0 |

`git log --all` additionally finds local branch-only commit `b0f7eaeaf132ef02eab1b8241db3658c6fb3a57b`, `2026-12-10`, `feat(web): build deterministic 3D store demo`, 44 files / 2859 additions / 24 deletions. It is the Phase 1 local branch tip but is not in HEAD ancestry; do not count it as another delivered phase. At the updated snapshot, origin/main has 20 ancestry commits, including the PR merge. The historical Phase 1 branch-only commit is not another delivered phase.

### Retained local verification output

These are exact summary excerpts from available work history, not reconstructed full logs. Duration differences between runs are preserved. `corepack pnpm` was used where the global pnpm executable was unavailable. No full service suite was rerun merely to write this pack.

| Working directory / command | Recorded output / result | Scope |
|---|---|---|
| Root: `corepack pnpm --filter @stockverse/web-3d api:generate` | `Generated forecasting.ts`, `Generated inventory.ts`, `Generated routing.ts` | Phase 8 fix; generated content already current |
| Root: `corepack pnpm --filter @stockverse/web-3d api:check` | `Generated API types match OpenAPI contracts.` | Pass |
| Root: `corepack pnpm --filter @stockverse/web-3d lint` | `eslint .`; exit 0 | Pass |
| Root: `corepack pnpm --filter @stockverse/web-3d typecheck` | `tsc --noEmit`; exit 0 | Pass |
| Root: `corepack pnpm --filter @stockverse/web-3d test` | `Test Files  6 passed (6)`; `Tests  16 passed (16)` | Pass |
| Root: `corepack pnpm --filter @stockverse/web-3d build` | `1395 modules transformed.`; `built in 25.71s` | Pass; large-chunk warning remains |
| Build's `audit:bundle` step | `Initial JS gzip: 186.16 KB (limit: 400 KB; lazy scene and three excluded)` | Pass; script divides bytes by 1024, so label actually denotes KiB |
| Root: `corepack pnpm --filter @stockverse/web-3d test:e2e` | `Store WebGL peak draw calls: 112`; `1 passed (1.2m)` | Demo scenario pass |
| Forecasting: `.venv/Scripts/pytest.exe` | `13 passed, 1 warning in 148.45s` | Historical local pass |
| Forecasting: `.venv/Scripts/pyright.exe --pythonpath .venv/Scripts/python.exe` | `0 errors, 0 warnings, 0 informations` | Explicit interpreter required locally |
| Forecasting: `.venv/Scripts/ruff.exe check` | `All checks passed!` | Pass |
| Routing: `.venv/Scripts/pytest.exe` | `8 passed, 1 warning in 9.76s` | Historical local pass |
| Routing: `.venv/Scripts/pyright.exe --pythonpath .venv/Scripts/python.exe` | `0 errors, 0 warnings, 0 informations` | Pass |
| Routing: `.venv/Scripts/ruff.exe check` | `All checks passed!` | Pass |
| Inventory: `mvn -B verify` | `Tests run: 11, Failures: 0, Errors: 0, Skipped: 0`; `BUILD SUCCESS`; `Total time: 56.705 s` | Final retained run after Docker compatibility fix; Java 21 and Docker available |
| Root: `git diff --check` | No whitespace errors; exit 0 | Historical fix verification |

Python runs reported a Starlette/AnyIO deprecation warning. A first Pyright attempt selected the wrong interpreter; the successful explicit-interpreter invocation above supersedes that failure. Earlier inventory runs failed before Docker compatibility and assertion fixes; they are not treated as passes.

The earlier evidence collection retained these Phase 8 Surefire summaries (a different run from the 56.705-second Maven output):

```text
Tests run: 1, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 14.67 s -- in com.stockverse.inventory.HealthControllerTest
Tests run: 9, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 28.60 s -- in com.stockverse.inventory.InventoryIntegrationTest
Tests run: 1, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.182 s -- in com.stockverse.inventory.OpenApiContractDriftTest
```

Reports are local ignored build artifacts, not committed judge-accessible files. Their summaries are reproduced here without local paths or machine details. The recorded successful Maven run connected to Docker Engine 29.10.1, used Testcontainers 1.20.4/PostgreSQL 16, and applied three Flyway migrations.

Selected Vite output sizes from the retained Phase 8 build (Vite decimal kB; base chunk names shown without content hashes):

| Chunk | Raw kB | Gzip kB |
|---|---:|---:|
| index JS | 638.87 | 190.62 |
| StoreCanvas | 1072.82 | 290.01 |
| MapLibre | 1130.14 | 312.09 |
| NetworkMap | 9.35 | 3.53 |
| LiveApp | 38.56 | 13.03 |

The bundle gate measures HTML module entry/preload files, excluding lazy scene/map chunks. Passing it does not mean the whole application download is under 400 KB. Draw-call measurement is a smoke-test sample, not a hardware-wide performance guarantee.

### Historical Phase 8 CI and deployment evidence (superseded)

Source: [GitHub Actions run 48962694901](https://github.com/Shevadesuyash/StockVerse/actions/runs/48962694901), head `2db64b77ae858ebc7ae33e73c1f23e401f37d4c5`; job conclusions read through the public GitHub API.

| Job | Exact conclusion | Qualification |
|---|---|---|
| web-3d | `success` | Workflow includes api:check, lint, typecheck, unit, build and demo E2E |
| forecasting | `success` | pytest, Pyright, Ruff configured |
| inventory | `success` | Maven verification configured |
| routing | `success` | pytest, Pyright, Ruff configured |
| repo | `success` | git diff --check configured |
| live-compose-e2e | `failure` | Failed step: `Run docker compose -f infra/docker-compose.yml up --build -d --wait --wait-timeout 600` |

The preceding failed run is historical. The Phase 9 commits address runtime startup and E2E issues; the final PR run and main run below supersede its release status. An earlier empty PR query was a snapshot before PR #1 existed, not a current claim.

### Phase 9 / PR #1 final CI evidence

Public GitHub API reports PR #1 closed and merged, head `cbdff8e04f04dc75ed0207a8daa36f45411ac4c4`, merge `7096f88c8c83b7a187589e4bb035de40cf05d33e`, merged_at `2026-12-26T05:38:04Z`.

[PR CI run 51903510501](https://github.com/Shevadesuyash/StockVerse/actions/runs/51903510501), created `2026-12-26T05:33:01Z`, has these exact job conclusions:

| Job | Conclusion |
|---|---|
| web-3d | success |
| forecasting | success |
| inventory | success |
| routing | success |
| repo | success |
| live-compose-e2e | success |

[Main CI 51904030427](https://github.com/Shevadesuyash/StockVerse/actions/runs/51904030427) and [Pages 51904030471](https://github.com/Shevadesuyash/StockVerse/actions/runs/51904030471), both created `2026-12-26T05:38:06Z`, report success on merge `7096f88`.

Retained Phase 9 local outputs: web `19 passed (19)`; forecasting `15 passed, 1 warning in 70.87s (0:01:10)`; Pyright `0 errors, 0 warnings, 0 informations`; Ruff `All checks passed!`; bundle gate `Initial JS gzip: 187.29 KB (limit: 400 KB; lazy scene and three excluded)`; earlier root-path browser smoke `Store WebGL peak draw calls: 96`, `1 passed (1.1m)`. Local inventory verification failed when Docker was unavailable; the later public inventory CI success is separate evidence, not a rewritten local result. `mvn -B -DskipTests package` for the SnakeYAML fix reported `BUILD SUCCESS`, with tests skipped as requested. The local subpath browser rerun was not established as passing in the retained conversation.

### Fresh live Pages browser verification

A new headless Chromium/Playwright check against https://shevadesuyash.github.io/StockVerse/ completed successfully during this documentation update. It dismissed onboarding, selected Admin and SKU-001, clicked -1 and Update Stock, then opened Network. Exact observation timestamp: `not logged` (the check did not emit one). This is an independent fresh check supporting the user's previously reported result.

```json
{"url":"https://shevadesuyash.github.io/StockVerse/","before":"14","after":"13","hub":"✦\nWEST HUB","stores":3,"routes":"4","consoleAndPageErrors":[],"httpErrors":[]}
```

`routes` is the rendered MapLibre feature count, which can include clipped fragments; it is evidence of visible route rendering, not a claim of four distinct delivery routes. HTTP monitoring covered this navigation and interaction sequence. This is demo verification, not a live backend test.

## 6. Known Limitations & Next Roadmap

| Area | Honest current boundary / next action |
|---|---|
| Public demo versus live services | Pages is standalone simulation. All six CI jobs, including live Compose E2E, now pass; this does not establish a publicly hosted production backend. |
| Data and forecast validity | Tiny deterministic seed data supports repeatable tests. No production demand benchmark, real customer result, or validated commercial forecast accuracy is claimed. Promotion uses held-out MAE, not proof of superiority on all series or all metrics. |
| Routing | Offline fallback is an approximation; road-accurate OSRM requires a prepared city/district extract. No large map data is committed. A production road-data deployment is not verified here. |
| Inventory replay | Exact serialized timestamp equivalence remains a caveat: the amended test checks stable fields. Add explicit precision normalization and response-equivalence coverage if exact replay is required. |
| Performance/accessibility/security | One browser smoke test and static checks do not constitute exhaustive device testing, accessibility certification, penetration testing, or proof of absence of every historical secret. This pack includes no credentials, emails, or private employer material. |
| Documentation/media | Record the planned 60-second video. Correct stale README scope statements and Compose commands. Use `docker compose -f infra/docker-compose.yml up --build --wait` from the repository root. |
| Evidence gaps | Specific bot-review findings, independently certified solo participation, exact workshop date, per-phase token costs and measured effort savings remain `not logged`. |
| Proposed Phase 10 | Warehouse mode: racks, inventory positions and picking visualization, reusing contracts and rendering budgets. This numbering is a proposal for the requested roadmap; the existing guide lists it only as later scope. |
| Proposed Phase 11 | Truck loading/bin-packing visualization and controlled replenishment automation with explicit evaluation and operational safeguards. Not implemented, scheduled, or acceptance-tested. Model additions would require license checks and baseline evaluation. |

For submission, the user confirms the one-month timing window. Retain the solo-participation declaration and attach a real walkthrough recording if the form requires it. This Markdown is the upload artifact; no PDF or video is claimed as generated by this update.
