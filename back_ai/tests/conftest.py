"""Pytest fixtures and test configuration."""

from __future__ import annotations

import os
from collections.abc import AsyncIterator
from typing import Any

os.environ.setdefault("BACK_AI_INTERNAL_TOKEN", "test-internal-token-not-for-production-use")
os.environ.setdefault("BACK_AI_DATABASE_URL", "postgresql+asyncpg://test:test@127.0.0.1:1/test")

import pytest
from httpx import ASGITransport, AsyncClient

from back_ai.main import create_app
from back_ai.services.llm import get_ai_client

INTERNAL_TOKEN = os.environ["BACK_AI_INTERNAL_TOKEN"]
INTERNAL_AUTH_HEADER = "X-Internal-Auth"


class _Delta:
    def __init__(self, content: str | None) -> None:
        self.content = content


class _Choice:
    def __init__(self, content: str | None) -> None:
        self.delta = _Delta(content)


class _Chunk:
    def __init__(self, content: str | None) -> None:
        self.choices = [_Choice(content)]


class _Message:
    def __init__(self, content: str) -> None:
        self.content = content


class _SyncChoice:
    def __init__(self, content: str) -> None:
        self.message = _Message(content)


class _Completion:
    def __init__(self, content: str) -> None:
        self.choices = [_SyncChoice(content)]


class _EmbeddingData:
    def __init__(self, vector: list[float]) -> None:
        self.embedding = vector


class _EmbeddingResponse:
    def __init__(self, vector: list[float]) -> None:
        self.data = [_EmbeddingData(vector)]


class _Stream:
    def __init__(self, tokens: list[str]) -> None:
        self._tokens = iter(tokens)

    def __aiter__(self) -> AsyncIterator[_Chunk]:
        return self

    async def __anext__(self) -> _Chunk:
        try:
            return _Chunk(next(self._tokens))
        except StopIteration as exc:
            raise StopAsyncIteration from exc

    async def __aenter__(self) -> _Stream:
        return self

    async def __aexit__(self, *exc_info: object) -> None:
        pass


class _Completions:
    def __init__(self, tokens: list[str], content: str) -> None:
        self._tokens = tokens
        self._content = content

    async def create(self, **kwargs: Any) -> Any:
        if kwargs.get("stream"):
            return _Stream(self._tokens)
        return _Completion(self._content)


class _Chat:
    def __init__(self, tokens: list[str], content: str) -> None:
        self.completions = _Completions(tokens, content)


class _Embeddings:
    def __init__(self, vector: list[float]) -> None:
        self._vector = vector

    async def create(self, **kwargs: Any) -> Any:
        return _EmbeddingResponse(self._vector)


class FakeAsyncOpenAI:
    """Minimal AsyncOpenAI double for unit tests."""

    def __init__(
        self,
        *,
        tokens: list[str] | None = None,
        content: str = "",
        vector: list[float] | None = None,
    ) -> None:
        self.chat = _Chat(tokens or [], content)
        self.embeddings = _Embeddings(vector or [])


@pytest.fixture
def app_with_fake_client() -> Any:
    """Yield a fresh app with the OpenAI client overridden by a fake."""
    fake = FakeAsyncOpenAI(
        tokens=["Hel", "lo", " world"],
        content="Hello world",
        vector=[0.1, 0.2, 0.3],
    )
    application = create_app()
    application.dependency_overrides[get_ai_client] = lambda: fake
    yield application
    application.dependency_overrides.clear()


@pytest.fixture
async def client(app_with_fake_client: Any) -> AsyncIterator[AsyncClient]:
    """Yield an authenticated httpx client (X-Internal-Auth preset) against the app."""
    transport = ASGITransport(app=app_with_fake_client)
    async with AsyncClient(
        transport=transport,
        base_url="http://test",
        headers={INTERNAL_AUTH_HEADER: INTERNAL_TOKEN},
    ) as http_client:
        yield http_client
