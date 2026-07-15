# back_ai

Internal **FastAPI** AI service for the `boiler_fullstack` monorepo. Owns the
AI surface: OpenAI-compatible **completions** (streamed over SSE) and
**embeddings**, backed by its own Postgres schema. It is **not exposed to
clients** — the Rust backend (`back/`) proxies all traffic to it. It ships as a
neutral, **AI-ready foundation** (no chatbot or product-specific domain); add
domain models and endpoints as your fork needs them.

## Architecture

```
front/  --SSE-->  back/ (Rust, auth + envelope + proxy)  --HTTP/SSE-->  back_ai (FastAPI)  --OpenAI-compat-->  provider
```

- **Transport:** HTTP + JSON + SSE (no gRPC). Rust is a transparent streaming reverse proxy.
- **Provider:** one `AsyncOpenAI(base_url, api_key)` client targets OpenAI, Ollama, vLLM,
  Groq, Together, Mistral — switch by changing `AI_BASE_URL` + `AI_API_KEY` only. Defaults
  point at local **Ollama** (zero cloud keys).
- **Persistence:** own schema (`back_ai.*`) in the shared Postgres instance. The boilerplate
  ships no tables by default; add SQLAlchemy models and Alembic migrations as needed.

## Prerequisites

- **Python 3.12** — pinned via `.python-version`; uv fetches it automatically (no manual install).
- **[uv](https://docs.astral.sh/uv/)** — package manager (`brew install uv`).
- **PostgreSQL** — shared with `back/` (data lives in the `back_ai` schema).
- Optional for local run: [Ollama](https://ollama.com) (`ollama pull llama3.1 nomic-embed-text`).

## Quickstart & running (uv)

```bash
cd back_ai
uv sync                                                       # install from uv.lock -> .venv (Python 3.12 via uv)

cp .env.example .env
# BACK_AI_INTERNAL_TOKEN = openssl rand -hex 32  (MUST match back/.env BACK_AI_INTERNAL_TOKEN)
# BACK_AI_DATABASE_URL   = your Postgres

uv run alembic upgrade head                                   # apply migrations (creates back_ai schema)
uv run uvicorn back_ai.main:app --reload --port 8001          # dev server (127.0.0.1:8001, internal)
```

`uv run <cmd>` executes anything inside the project venv — **no manual `source activate`**.
The server binds `127.0.0.1:8001`; clients never reach it directly, `back/` proxies it.

Switch provider with **zero code change** — only env:

```
AI_BASE_URL=https://api.openai.com/v1   AI_API_KEY=sk-...   AI_MODEL=gpt-4o-mini
```

## Commands

| Task | Command |
|------|---------|
| Sync deps (locked) | `uv sync` |
| Dev server | `uv run uvicorn back_ai.main:app --reload --port 8001` |
| Apply migrations | `uv run alembic upgrade head` |
| Create migration | `uv run alembic revision -m "describe change" --autogenerate` |
| Lint | `uv run ruff check .` |
| Format | `uv run ruff format .` |
| Type-check | `uv run mypy src` |
| Tests (80% gate) | `uv run pytest` |

## Project structure

```
back_ai/
  pyproject.toml          deps + [dependency-groups] dev + [optional-deps] agents + ruff/mypy/pytest/coverage
  uv.lock                 committed lockfile (reproducible installs)
  .python-version         pins Python 3.12 (uv-managed)
  alembic/                async migrations (version_table_schema=back_ai)
  src/back_ai/
    main.py               create_app() factory + async lifespan (logging init, engine dispose)
    config.py             Settings (pydantic-settings; BACK_AI_* + AI_* env, fail-fast)
    database.py           async SQLAlchemy engine + session + Base (MetaData schema=back_ai)
    logging.py            loguru + InterceptHandler (captures uvicorn/sqlalchemy; no raw print)
    security.py           X-Internal-Auth gate
    deps.py               AiClientDep alias
    routers/              health, completions (SSE), embeddings
    services/             llm (singleton AsyncOpenAI)
    models/               none by default (add domain models; auto-register on Base.metadata)
    schemas/              completion + embedding Pydantic models
    agents/               AgentRunner seam (Protocol + stub + lazy factory; no langgraph)
    agents_langgraph/     OPTIONAL langgraph adapter (loaded only with [agents] extra)
  tests/                  pytest; FakeAsyncOpenAI + mocked AsyncSession (no live provider/DB)
```

## SSE event contract (`POST /ai/completions`)

The stream emits **named** SSE events (`event:` line + `data:` JSON, frames separated by a
blank line):

| event   | data                                 | meaning                                              |
|---------|--------------------------------------|------------------------------------------------------|
| `token` | `{"content": "<delta>"}`             | one content delta                                    |
| `done`  | `{}`                                 | stream complete                                      |
| `error` | `{"message": "...", "code": "..."}`  | terminal error then close (`timeout` / `connection_error` / `rate_limit` / `auth_error` / `api_error`) |

Frontend consumer: `front/src/lib/sse.ts` (fetch-based reader) + `front/src/lib/ai.ts`.

## Endpoints

| Method | Path                       | Description                                      |
|--------|----------------------------|--------------------------------------------------|
| GET    | `/health`                  | Liveness + version (public)                      |
| GET    | `/ai/health`               | Internal liveness, **no LLM call**               |
| POST   | `/ai/completions`          | OpenAI-compatible completion, **SSE stream**     |
| POST   | `/ai/completions/sync`     | OpenAI-compatible completion, **JSON**           |
| POST   | `/ai/embeddings`           | OpenAI-compatible embeddings, JSON               |

All `/ai/*` routes require:
- `X-Internal-Auth: <token>` — shared secret forwarded by `back/` (401 if missing/mismatched).

`back_ai` binds to `127.0.0.1` only.

## Environment variables

Read at startup via pydantic-settings (fail-fast). See `.env.example` for the full file.

| Variable                  | Default                        | Purpose                                                          |
|---------------------------|--------------------------------|------------------------------------------------------------------|
| `BACK_AI_HOST` / `PORT`   | `127.0.0.1` / `8001`           | uvicorn bind (keep localhost — internal)                         |
| `BACK_AI_DATABASE_URL`    | — (required)                   | `postgresql+asyncpg://...`; same Postgres as `back/`             |
| `BACK_AI_DB_SCHEMA`       | `back_ai`                      | schema for tables + alembic version table                        |
| `BACK_AI_INTERNAL_TOKEN`  | — (required)                   | shared secret; **MUST match** `back/`'s `BACK_AI_INTERNAL_TOKEN` |
| `LOG_LEVEL`               | `INFO`                         | loguru level                                                     |
| `AI_BASE_URL`             | `http://localhost:11434/v1`    | OpenAI-compatible endpoint (Ollama default)                      |
| `AI_API_KEY`              | `ollama`                       | provider key (non-empty required even for local)                 |
| `AI_MODEL`                | `llama3.1`                     | completion model id                                              |
| `AI_EMBEDDING_MODEL`      | `nomic-embed-text`             | embedding model id                                               |
| `AI_TIMEOUT`              | `60`                           | per-call model timeout (seconds)                                 |

## Testing

```bash
uv run pytest            # ruff + mypy also green; 80% coverage gate enforced
```

- Unit tests mock `AsyncOpenAI` (a `FakeAsyncOpenAI` double — **no live provider** needed) and
  the DB session (a `FakeSession` — **no live Postgres** needed).
- The live provider + live DB path is exercised manually (see the root `README.md` end-to-end
  verification: `ollama serve` + `alembic upgrade head` + `curl -N`).
- Tooling: **ruff** (lint + format, replaces black/isort/flake8), **mypy** (strict), **pytest**
  + pytest-asyncio (`asyncio_mode=auto`) + pytest-cov.

## Agents (optional)

The lean core ships **without langchain**. To add a langgraph/deepagents-backed agent:

```bash
uv sync --extra agents
```

Then implement the adapter in `src/back_ai/agents_langgraph/` (see
`src/back_ai/agents/README.md`). The default `AgentRunner` seam stays intact and the core
keeps booting even when langgraph is absent.
