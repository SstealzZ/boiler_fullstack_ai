# boiler_fullstack

Fullstack monorepo: a React 19 + TypeScript + Vite frontend (`front/`) backed by
a Rust (axum 0.8) + PostgreSQL API (`back/`), with an internal FastAPI AI service
(`back_ai/`) that the Rust backend proxies for all AI work. Each surface is an
independent project under its own directory. There is no root workspace.

## Architecture

```text
boiler_fullstack/
|-- front/                    React 19 + TS + Vite 8 + Tailwind v4 (Bun)
|   |-- src/
|   |   |-- app/              app shell + router + pages
|   |   |-- components/ui/    primitives (button, dialog, input, label, ...)
|   |   |-- hooks/            useTheme, useItems, ...
|   |   |-- lib/              logger, api client, env, utils (cn)
|   |   |-- providers/        QueryProvider (+ Toaster)
|   |   `-- styles/           tokens / theme / global CSS (oklch)
|   `-- e2e/                  Playwright specs
|-- back/                     Rust 2021 + axum 0.8 + tokio + sqlx (PostgreSQL)
|   |-- src/
|   |   |-- routes/           route groups (health, items)
|   |   |-- config/           env-driven configuration
|   |   |-- db/               PgPool connection
|   |   |-- lib.rs            app() Router builder + run() server bind
|   |   `-- main.rs           entrypoint (tracing init)
|   `-- migrations/           sqlx migrations (committed, applied on startup)
|-- back_ai/                  FastAPI AI service (internal; proxied by back/)
|   |-- src/back_ai/          app factory, config, async DB, routers, services
|   |-- alembic/              async migrations (dedicated back_ai schema)
|   `-- pyproject.toml        ruff + mypy + pytest (80% gate); [agents] opt-in
|-- .github/workflows/ci.yml  CI: lint + test all three surfaces
`-- .claude/                  project conventions + machine-enforcement hooks
```

The frontend talks to the backend through a `/api` prefix (Vite dev proxy in
development, CORS in production). API responses follow a consistent envelope:
`{ success, data, error }`. AI requests under `/api/ai/*` are proxied by the
Rust backend to the internal `back_ai` service (HTTP + JSON + SSE); `back_ai` is
bound to localhost and never exposed to clients directly.

## Prerequisites

| Tool       | Version            | Notes                                   |
| ---------- | ------------------ | --------------------------------------- |
| Bun        | >= 1.2             | Frontend package manager + script runner |
| Rust       | stable (>= 1.85)   | Backend toolchain (edition 2021)        |
| PostgreSQL | >= 14             | Shared by back/ and back_ai (16 in CI)  |
| Python     | >= 3.12           | AI service (`back_ai/`)                 |

## Quickstart

### 1. Backend

```bash
cp back/.env.example back/.env
# edit back/.env: set DATABASE_URL to point at your PostgreSQL instance
cd back
cargo run                 # applies migrations, listens on http://127.0.0.1:3000
```

Smoke checks:

```bash
curl http://127.0.0.1:3000/health
curl http://127.0.0.1:3000/api/items
```

### 2. Frontend

```bash
cp front/.env.example front/.env
cd front
bun install
bun run dev                # Vite HMR on http://localhost:5173
```

The dev server proxies `/api` to the backend, so run both surfaces concurrently.

### 3. AI service (`back_ai`)

```bash
cp back_ai/.env.example back_ai/.env
# edit back_ai/.env: set BACK_AI_DATABASE_URL and BACK_AI_INTERNAL_TOKEN
# (the token MUST match back/.env BACK_AI_INTERNAL_TOKEN)
cd back_ai
uv sync                       # creates .venv + uv.lock (Python pinned via .python-version)
uv run alembic upgrade head
uv run uvicorn back_ai.main:app --reload --port 8001   # internal; proxied by back/
```

Run all three surfaces concurrently. With local Ollama
(`ollama pull llama3.1 nomic-embed-text && ollama serve`) the boilerplate streams
completions with zero cloud keys; switch providers by changing `AI_BASE_URL` +
`AI_API_KEY` only.

### 4. AI design tooling (optional)

The repo ships an [Impeccable](https://impeccable.style) design skill (23
`/impeccable <command>` commands) plus a deterministic UI anti-pattern detector.
It is install-time runtime (git-ignored, like the ECC config), so install it
once per clone:

```bash
bunx impeccable install               # installs the design skill
/impeccable hooks on                  # enables the PostToolUse detector hook
bunx impeccable detect front/src/     # run the detector manually anytime
```

`/impeccable hooks on` wires a Claude Code hook that scans UI files after each
edit and surfaces findings as a system reminder (it does not block edits). CI
runs the detector on `front/src/` as a PR gate with no local setup required.

## Scripts

### Frontend (`cd front`)

| Task                       | Command         |
| -------------------------- | --------------- |
| Dev server (HMR)           | `bun run dev`   |
| Type-check                 | `bun run typecheck` |
| Lint (oxlint)              | `bun run lint`  |
| Unit tests (Vitest)        | `bun run test:run` |
| Build (type-check + bundle)| `bun run build` |
| Preview production build   | `bun run preview` |
| E2E (Playwright)           | `bun run e2e`   |

### Backend (`cd back`)

| Task                       | Command                          |
| -------------------------- | -------------------------------- |
| Dev server                 | `cargo run`                      |
| Build                      | `cargo build`                    |
| Test (integration)         | `cargo test`                     |
| Lint (warnings = errors)   | `cargo clippy -- -D warnings`    |
| Format check               | `cargo fmt --check`              |
| Apply migrations           | `cargo run` (auto-applied on startup) |

### AI service (`cd back_ai`) — managed by [uv](https://docs.astral.sh/uv/) (`uv.lock` committed)

| Task                       | Command                                                  |
| -------------------------- | -------------------------------------------------------- |
| Sync deps (locked)         | `uv sync`                                                |
| Dev server                 | `uv run uvicorn back_ai.main:app --reload --port 8001`   |
| Apply migrations           | `uv run alembic upgrade head`                            |
| Create migration           | `uv run alembic revision -m "..." --autogenerate`        |
| Lint (ruff)                | `uv run ruff check .`                                    |
| Format                     | `uv run ruff format .`                                   |
| Type-check (mypy)          | `uv run mypy src`                                        |
| Tests (coverage gate 80%)  | `uv run pytest`                                          |

## Environment variables

Each surface ships a committed `.env.example`. Copy it to `.env` and fill in real
values. `.env` files are git-ignored; `.env.example` files are tracked.

- Backend: see [`back/.env.example`](back/.env.example). Key variables:
  - `DATABASE_URL` (canonical PostgreSQL connection string read by sqlx)
  - `HOST`, `PORT` (server bind address)
  - `RUST_LOG` (tracing log level)
  - `CORS_ORIGINS` (comma-separated allowed origins)
- Frontend: see [`front/.env.example`](front/.env.example). Key variable:
  - `VITE_API_URL` (base URL for API requests; `/api` uses the dev proxy)
- AI service: see [`back_ai/.env.example`](back_ai/.env.example). Key variables:
  - `BACK_AI_DATABASE_URL` (PostgreSQL; back_ai data lives in the `back_ai` schema)
  - `BACK_AI_INTERNAL_TOKEN` (shared secret; MUST match `back/`'s `BACK_AI_INTERNAL_TOKEN`)
  - `AI_BASE_URL` / `AI_API_KEY` / `AI_MODEL` (OpenAI-compatible; defaults to local Ollama)

## Tech stack

**Frontend** - React 19, TypeScript, Vite 8, Tailwind CSS v4 (config-less,
`@theme inline`), oklch design tokens, radix-ui primitives, lucide-react icons,
react-router v7, TanStack Query, zod (boundary validation), sonner (toasts),
oxlint. Bun is the package manager. Testing: Vitest + Testing Library (unit) and
Playwright (E2E).

**Backend** - Rust 2021, axum 0.8, tokio, sqlx (PostgreSQL, runtime-checked
queries), serde, chrono, tracing + tracing-subscriber (structured logging),
tower-http (CORS, trace, compression, timeout), thiserror + anyhow (errors).
Graceful shutdown on Ctrl-C / SIGTERM. Migrations auto-apply on startup.

**AI service** - Python 3.12+, FastAPI (async, native `fastapi.sse` for token
streaming), a single OpenAI-compatible `AsyncOpenAI` client (OpenAI / Ollama /
vLLM / Groq / Together / Mistral via `AI_BASE_URL`), async SQLAlchemy 2.x +
asyncpg (dedicated `back_ai` schema), Alembic (async), pydantic v2 +
pydantic-settings, loguru. Optional `[agents]` extra: langgraph +
`langgraph-checkpoint-postgres` + deepagents. Tooling: ruff (lint + format),
mypy (strict), pytest (80% coverage gate).

## Testing

```bash
# Frontend unit/component tests (Vitest)
cd front && bun run test:run

# Backend integration tests (tower::ServiceExt against the in-process Router)
cd back && cargo test

# Frontend E2E (Playwright) - install browsers first
cd front && bun run e2e:install && bun run e2e
```

CI (`.github/workflows/ci.yml`) runs lint, an Impeccable UI anti-pattern scan,
type-check, unit tests, and build for the frontend, plus `cargo fmt --check`,
`cargo clippy -- -D warnings`, and `cargo test` for the backend against a
PostgreSQL service container.

## Conventions

Authoritative project rules live in:

- [`CLAUDE.md`](CLAUDE.md) - repo orientation and command reference.
- [`.claude/rules/ecc/common/project-conventions.md`](.claude/rules/ecc/common/project-conventions.md) - overrides the generic ECC rules where they differ.

Highlights: monolithic-but-modular, files capped at 400 lines, one function = one
responsibility, no inline comments, English Google-style docstrings, no emoji,
structured logging only (`tracing` backend / `src/lib/logger.ts` frontend),
lucide-react for icons. Machine enforcement is wired in `.claude/settings.json`
(line-count + emoji guards, format/lint hooks, stop-time verification).
