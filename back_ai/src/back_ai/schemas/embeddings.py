"""Request and response schemas for the AI embeddings endpoint."""

from pydantic import BaseModel, Field


class EmbeddingRequest(BaseModel):
    """Body for POST /ai/embeddings."""

    input: str = Field(min_length=1)
    model: str | None = None


class EmbeddingResponse(BaseModel):
    """Embedding vector result."""

    embedding: list[float]
    model: str
