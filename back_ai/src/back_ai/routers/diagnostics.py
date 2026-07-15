"""AI diagnostics: internal liveness (no LLM call)."""

from fastapi import APIRouter, Depends

from back_ai import __version__
from back_ai.config import get_settings
from back_ai.schemas.diagnostics import AiHealthResponse
from back_ai.security import require_internal_token

router = APIRouter(
    prefix="/ai",
    tags=["ai"],
    dependencies=[Depends(require_internal_token)],
)


@router.get("/health", response_model=AiHealthResponse)
async def ai_health() -> AiHealthResponse:
    """Return service liveness and the configured provider target.

    Does NOT call the LLM provider; use this to confirm the back -> back_ai
    channel (reachability + internal token) independently of the provider.
    """
    settings = get_settings()
    return AiHealthResponse(
        status="ok",
        version=__version__,
        provider_base_url=settings.ai_base_url,
        default_model=settings.ai_model,
    )
