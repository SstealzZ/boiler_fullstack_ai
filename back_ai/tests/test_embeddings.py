"""AI embeddings endpoint tests."""

from httpx import AsyncClient


async def test_embeddings_returns_vector(client: AsyncClient) -> None:
    """POST /ai/embeddings returns the embedding vector and model."""
    response = await client.post("/ai/embeddings", json={"input": "hello"})
    assert response.status_code == 200
    body = response.json()
    assert body["embedding"] == [0.1, 0.2, 0.3]
    assert body["model"] == "nomic-embed-text"


async def test_embeddings_rejects_empty_input(client: AsyncClient) -> None:
    """POST /ai/embeddings rejects empty input."""
    response = await client.post("/ai/embeddings", json={"input": ""})
    assert response.status_code == 422
