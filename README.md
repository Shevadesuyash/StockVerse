# StockVerse

StockVerse is a 3D AI supply chain platform. The repository currently contains the Phase 0 monorepo scaffold; service endpoints only report health and no product features are implemented.

## Local development

- Web: `cd apps/web-3d && pnpm install && pnpm dev` (runs in demo mode by default)
- Python services: install each service's `pyproject.toml` dependencies, then run `uvicorn app.main:app --reload` from its service directory.
- Inventory: `cd services/inventory && mvn spring-boot:run`
- Infrastructure: `docker compose -f infra/docker-compose.yml up`

Copy `.env.example` to `.env` to customize local settings. Do not commit `.env`.

## Checks

The web checks are `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` from `apps/web-3d`. Python service checks are `pytest`, `pyright`, and `ruff check`. Inventory uses `mvn verify`.
