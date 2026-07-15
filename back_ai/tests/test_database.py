"""Database layer and model metadata tests (no live Postgres required)."""

import pytest

import back_ai.database as db
from back_ai.database import Base, get_db_session


def test_base_metadata_uses_back_ai_schema() -> None:
    """The declarative metadata is schema-qualified to the back_ai namespace."""
    assert Base.metadata.schema == "back_ai"


class _FakeSession:
    def __init__(self) -> None:
        self.rolled_back = False

    async def __aenter__(self) -> "_FakeSession":
        return self

    async def __aexit__(self, *exc_info: object) -> None:
        return None

    async def rollback(self) -> None:
        self.rolled_back = True


async def test_get_db_session_yields_then_closes(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """get_db_session yields a session and rolls back on exception."""
    fake = _FakeSession()
    monkeypatch.setattr(db, "AsyncSessionLocal", lambda: fake)

    generator = get_db_session()
    session = await generator.__anext__()
    assert session is fake

    with pytest.raises(ValueError):
        await generator.athrow(ValueError, ValueError("boom"))
    assert fake.rolled_back
