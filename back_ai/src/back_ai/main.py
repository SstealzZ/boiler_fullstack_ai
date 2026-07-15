"""FastAPI application factory and lifespan wiring."""

from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from back_ai.database import engine
from back_ai.logging import setup_logging
from back_ai.routers import completions, diagnostics, embeddings, health


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None, None]:
    """Run one-time setup on startup; dispose the DB engine on shutdown."""
    setup_logging()
    yield
    await engine.dispose()


def create_app() -> FastAPI:
    """Build the configured FastAPI application.

    No CORS middleware: back_ai is an internal service (bound to 127.0.0.1,
    called server-side only by the Rust backend). CORS is a browser-enforced
    mechanism and does not apply to this hop.
    """
    app = FastAPI(title="Back AI", version="0.1.0", lifespan=lifespan)
    app.include_router(health.router)
    app.include_router(completions.router)
    app.include_router(embeddings.router)
    app.include_router(diagnostics.router)
    return app


app = create_app()
