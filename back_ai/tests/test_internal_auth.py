"""Internal-auth gate tests."""

from typing import Any

from httpx import ASGITransport, AsyncClient


async def test_ai_completion_sync_rejects_missing_internal_token(
    app_with_fake_client: Any,
) -> None:
    """POST /ai/completions/sync without X-Internal-Auth returns 401."""
    transport = ASGITransport(app=app_with_fake_client)
    async with AsyncClient(transport=transport, base_url="http://test") as http_client:
        response = await http_client.post(
            "/ai/completions/sync",
            json={"messages": [{"role": "user", "content": "hi"}]},
        )
    assert response.status_code == 401


async def test_ai_completion_sync_rejects_wrong_internal_token(
    app_with_fake_client: Any,
) -> None:
    """POST /ai/completions/sync with a wrong X-Internal-Auth returns 401."""
    transport = ASGITransport(app=app_with_fake_client)
    async with AsyncClient(
        transport=transport,
        base_url="http://test",
        headers={"X-Internal-Auth": "wrong"},
    ) as http_client:
        response = await http_client.post(
            "/ai/completions/sync",
            json={"messages": [{"role": "user", "content": "hi"}]},
        )
    assert response.status_code == 401
