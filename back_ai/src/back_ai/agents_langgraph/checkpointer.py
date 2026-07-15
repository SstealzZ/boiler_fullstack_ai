"""Async Postgres checkpointer for langgraph (requires the ``agents`` extras).

Top-level ``langgraph`` import makes this module fail to import when the extras
are absent, routing the seam factory to the stub.
"""

from typing import Any

from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver

from back_ai.config import get_settings


def build_checkpointer() -> Any:
    """Build the AsyncPostgresSaver from the configured database URL.

    Returns:
        An uninitialized ``AsyncPostgresSaver`` context manager. Call
        ``await checkpointer.setup()`` once before first use to create the
        checkpoint tables. Set ``LANGGRAPH_STRICT_MSGPACK=true`` in production.
    """
    settings = get_settings()
    database_url = settings.database_url.replace("postgresql+asyncpg://", "postgresql://")
    return AsyncPostgresSaver.from_conn_string(database_url)
