# boiler_fullstack

Monorepo: a React/TypeScript/Vite frontend (`front/`), a Rust/axum backend (`back/`), and
an internal FastAPI AI service (`back_ai/`) that the Rust backend proxies for all AI work
(HTTP + JSON + SSE). There is no root workspace — run commands from the relevant subdirectory.

## Project conventions

Authoritative project rules live in [.claude/rules/ecc/common/project-conventions.md](.claude/rules/ecc/common/project-conventions.md) — they **override** the generic ECC rules where they differ. Highlights:

- **Monolithic but modular** — one app per surface; strict module seams by domain.
- **Professional code** — explicit errors, named constants, toolchain-enforced consistency.
- **Files ≤ 400 lines** (hard cap; overrides ECC's 800). Approaching ~300 → split.
- **One function = one responsibility** — short, pure core; side effects at the edges.
- **No inline comments** — self-documenting code; docstrings carry the intent.
- **English Google-style docstrings** — `/** */` JSDoc (TS) / `///` rustdoc (Rust).
- **No emoji** in source, comments, logs, commit/PR titles.
- **Loguru-like logging** — `tracing` + `tracing-subscriber` (Rust); one structured `src/lib/logger.ts` (TS, `pino` optional). No raw `console.*` / `println!`.
- **Icons via `lucide-react`** — tree-shake named imports; lucide chart glyphs for data-viz.

> **Already in place:** `lucide-react` (icons) and `tracing` + `tracing-subscriber` (logging) are installed and wired. **Machine-enforcement is active:** oxlint `max-lines` (400) / `no-console` (error), `#![deny(clippy::print_stdout, clippy::dbg_macro)]`, and the emoji / line-count / verify hooks in `.claude/hooks/`.

## Layout

```
front/    React 19 + TypeScript + Vite 8, package manager = Bun, linter = oxlint
back/     Rust (edition 2021) + axum 0.8 + tokio + SQLx/PostgreSQL, integration tests via tower::ServiceExt
back_ai/  Python 3.12+ FastAPI (async) — internal AI service; OpenAI-compatible completions/embeddings over SSE; proxied by back/
```

## Frontend (`front/`)

| Task | Command |
|------|---------|
| Dev server (Vite HMR) | `bun run dev` |
| Build (type-check + bundle) | `bun run build` → `tsc -b && vite build` |
| Type-check only | `bun run typecheck` → `tsc -b --noEmit` |
| Lint | `bun run lint` → `oxlint` |
| Unit tests | `bun run test:run` → `vitest run` (coverage: `bun run coverage`) |
| E2E | `bun run e2e` → `playwright test` (`bun run e2e:install` for browsers) |
| Preview production build | `bun run preview` |

Install deps with `bun install`.

Stack: React 19 + Tailwind v4 (config-less) + TanStack Query + react-router v7. Layout: `src/app/` (shell + router + pages), `src/components/ui/` (design system), `src/lib/` (api, env, logger, utils), `src/hooks/`, `src/providers/`, `src/styles/` (tokens → theme → global). Dark/light theme toggles `.dark` on `<html>`.

## Backend (`back/`)

| Task | Command |
|------|---------|
| Dev server | `cargo run` → listens on `http://127.0.0.1:3000` (graceful shutdown on Ctrl-C / SIGTERM) |
| Build | `cargo build` |
| Test | `cargo test` (unit + integration in `back/tests/`; DB-backed tests auto-skip without `DATABASE_URL`) |
| Lint | `cargo clippy -- -D warnings` |
| Format | `cargo fmt` |

App structure: `src/main.rs` (entry) → `src/lib.rs` (`app()` builds the Router, `run()` binds the server, `init_tracing()` runs once) → `src/routes/` (route groups; add new groups via `routes::router().merge(...)`) with `src/config/`, `src/db/`, `src/error.rs`, `src/middleware.rs`, `src/response.rs`, `src/state.rs`. `app()` is public so tests exercise the Router without binding a port. SQLx migrations in `migrations/` run on startup.

Persistence: PostgreSQL via SQLx; `run()` builds the pool, runs migrations, then serves. Env read by `src/config/`: `DATABASE_URL` (or the `POSTGRES_*` fields), `HOST`, `PORT`, `CORS_ORIGINS`, `RUST_LOG`. See `README.md` for the full reference and `back/.env.example`.

Endpoints: `GET /health` → `200` `{ status: "ok", version, timestamp }`; `GET /api/items` → recent items. All responses use the `ApiResponse<T>` envelope (`{ success, data?, error? }`).

AI proxy: `POST /api/ai/completions` (SSE stream) + `POST /api/ai/completions/sync` + `POST /api/ai/embeddings` + `GET /api/ai/health` (internal liveness, no LLM) — all `AuthUser`-protected, forwarded to `back_ai` via `src/ai/client.rs` (`AiClient`). SSE responses are piped through byte-for-byte (`Body::from_stream`) on a router mounted under `middleware::with_streaming_layers` (no global timeout/compression, which would break long streams). Upstream failures map to `AppError::UpstreamAi` (502 `error.upstream_unreachable` / 504 `error.upstream_timeout`). The dashboard splits the connection check into two independent probes: `GET /api/ai/health` (back to back_ai) and `/api/ai/embeddings` (back_ai to LLM).

## Backend AI (`back_ai/`)

Managed by [uv](https://docs.astral.sh/uv/) (`uv.lock` committed, `.venv` git-ignored; Python pinned via `back_ai/.python-version`). Dev deps live in `[dependency-groups]`, agents in `[project.optional-dependencies]`.

| Task | Command |
|------|---------|
| Sync deps (locked) | `uv sync` |
| Dev server (internal) | `uv run uvicorn back_ai.main:app --reload --port 8001` |
| Apply migrations | `uv run alembic upgrade head` |
| Create migration | `uv run alembic revision -m "..." --autogenerate` |
| Lint + format | `uv run ruff check . && uv run ruff format .` |
| Type-check | `uv run mypy src` (strict) |
| Tests (coverage gate 80%) | `uv run pytest` |

FastAPI service owning the AI surface (no product domain by default). App factory `create_app()` + async lifespan in `src/back_ai/main.py`; `src/back_ai/config.py` (`Settings` via pydantic-settings, `BACK_AI_*` + `AI_*` env); `src/back_ai/database.py` (async SQLAlchemy 2.x + asyncpg, dedicated `back_ai` schema); `src/back_ai/logging.py` (loguru + InterceptHandler); `src/back_ai/security.py` (`X-Internal-Auth` gate); `src/back_ai/services/llm.py` (singleton `AsyncOpenAI`, OpenAI-compatible); `src/back_ai/routers/` (completions SSE via `fastapi.sse`, embeddings, health). Alembic async in `alembic/` (`version_table_schema=back_ai`). No raw `print()` (ruff `T20`).

Defaults to local Ollama (zero cloud keys); switch provider via `AI_BASE_URL` + `AI_API_KEY`. Optional `[agents]` extra (langgraph + langgraph-checkpoint-postgres + deepagents) behind the `src/back_ai/agents/` seam — not installed by default.

Env: `BACK_AI_DATABASE_URL`, `BACK_AI_DB_SCHEMA`, `BACK_AI_INTERNAL_TOKEN` (must match `back/`'s `BACK_AI_INTERNAL_TOKEN`), `BACK_AI_HOST`/`PORT`, `AI_BASE_URL`/`AI_API_KEY`/`AI_MODEL`/`AI_EMBEDDING_MODEL`, `LOG_LEVEL`. See `back_ai/.env.example`.

## Notes

- No root-level package manager; `front/`, `back/`, and `back_ai/` are independent projects.
- ECC onboarding config: `ecc-install.json` (target `claude-project`, modules `rules-core`, `framework-language`, `workflow-quality`). Re-apply with `node ~/.claude/plugins/marketplaces/ecc/scripts/install-apply.js --config ecc-install.json`.

## Design tooling (Impeccable)

[Impeccable](https://impeccable.style) is a design skill (23 `/impeccable <command>` commands) plus a deterministic UI anti-pattern detector. It is **install-time runtime** (git-ignored, like the ECC config) — a fresh clone has neither the skill nor the local hook, so set it up per machine:

| Task | Command |
|------|---------|
| Install the skill (per clone) | `bunx impeccable install` |
| Enable the detector hook (per clone) | `/impeccable hooks on` |
| Run the detector manually | `bunx impeccable detect front/src/` |

- The detector hook lives in `.claude/settings.local.json` (machine-local): it runs after Edit/Write on UI files and surfaces findings as a system reminder — it does **not** block edits. The project uses Bun, so run the impeccable CLI via `bunx`.
- In text mode the detector is silent when there are zero findings; use `--json` (or `--quiet`) for an explicit report: `bunx impeccable detect front/src/ --json`.
- CI runs `bunx impeccable detect front/src/` on every PR (`.github/workflows/ci.yml`) with **no local setup required**.
- `bunx impeccable install` re-detects `.github/` and re-creates GitHub Copilot artifacts — pick **Customize** at the prompt to target Claude Code only, or delete `.github/skills/` + `.github/hooks/` afterward.
