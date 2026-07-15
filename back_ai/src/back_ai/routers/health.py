"""Health-check endpoint."""

from fastapi import APIRouter

from back_ai import __version__

router = APIRouter(tags=["health"])


@router.get("/health")
async def health() -> dict[str, str]:
    """Return service liveness and version."""
    return {"status": "ok", "version": __version__}
