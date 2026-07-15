"""Async SQLAlchemy engine, session factory, and declarative base.

All tables live in the dedicated ``back_ai`` Postgres schema (same instance as
``back/``, isolated namespace). The schema is set both via ``search_path`` on the
asyncpg connection and by qualifying the declarative metadata.
"""

from collections.abc import AsyncGenerator
from typing import Annotated

from fastapi import Depends
from sqlalchemy import MetaData
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

from back_ai.config import get_settings


def _build_engine() -> AsyncEngine:
    """Build the async engine from settings (called once at module load)."""
    settings = get_settings()
    return create_async_engine(
        settings.database_url,
        pool_pre_ping=True,
        pool_use_lifo=True,
        pool_size=settings.db_pool_size,
        max_overflow=settings.db_max_overflow,
        connect_args={"server_settings": {"search_path": f"{settings.db_schema},public"}},
    )


engine: AsyncEngine = _build_engine()
AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
)

SCHEMA_NAME: str = get_settings().db_schema


class Base(DeclarativeBase):
    """Declarative base; all tables are qualified to the back_ai schema."""

    metadata = MetaData(schema=SCHEMA_NAME)


async def get_db_session() -> AsyncGenerator[AsyncSession, None]:
    """Yield an ``AsyncSession`` and ensure it closes after the request.

    Yields:
        An async DB session.

    Raises:
        Exception: Propagates any error after rolling the session back.
    """
    async with AsyncSessionLocal() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise


DbSession = Annotated[AsyncSession, Depends(get_db_session)]
