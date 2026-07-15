"""AI diagnostics endpoint tests."""

from typing import Any

from httpx import ASGITransport, AsyncClient


async def test_ai_health_returns_ok_without_calling_llm(client: AsyncClient) -> None:
    """GET /ai/health returns liveness + provider config (no LLM call)."""
    response = await client.get("/ai/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["version"]
    assert body["provider_base_url"]
    assert body["default_model"]


async def test_ai_health_rejects_missing_internal_token(app_with_fake_client: Any) -> None:
    """GET /ai/health without X-Internal-Auth returns 401."""
    transport = ASGITransport(app=app_with_fake_client)
    async with AsyncClient(transport=transport, base_url="http://test") as http_client:
        response = await http_client.get("/ai/health")
    assert response.status_code == 401
