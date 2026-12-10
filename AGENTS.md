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
