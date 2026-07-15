"""AI embeddings endpoint."""

from fastapi import APIRouter, Depends, HTTPException, status
from openai import APIError

from back_ai.config import get_settings
from back_ai.deps import AiClientDep
from back_ai.schemas.embeddings import EmbeddingRequest, EmbeddingResponse
from back_ai.security import require_internal_token
from back_ai.services.llm import embed

router = APIRouter(
    prefix="/ai",
    tags=["ai"],
    dependencies=[Depends(require_internal_token)],
)


@router.post("/embeddings", response_model=EmbeddingResponse)
async def create_embedding(req: EmbeddingRequest, client: AiClientDep) -> EmbeddingResponse:
    """Generate an embedding vector via the OpenAI-compatible endpoint."""
    settings = get_settings()
    model = req.model or settings.ai_embedding_model
    try:
        vector = await embed(client, req.input, model)
    except APIError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc) or "embedding error",
        ) from exc
    return EmbeddingResponse(embedding=vector, model=model)
