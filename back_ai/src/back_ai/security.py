"""Internal auth: validate the shared X-Internal-Auth header set by the Rust backend."""

import hmac
from typing import Annotated

from fastapi import Header, HTTPException, status

from back_ai.config import get_settings

INTERNAL_AUTH_HEADER = "X-Internal-Auth"


async def require_internal_token(
    x_internal_auth: Annotated[str | None, Header(alias=INTERNAL_AUTH_HEADER)] = None,
) -> None:
    """Reject requests missing or mismatching the shared internal token.

    Args:
        x_internal_auth: The forwarded internal token header value.

    Raises:
        HTTPException: 401 when the header is absent or does not match.
    """
    expected = get_settings().internal_token
    if not x_internal_auth or not hmac.compare_digest(x_internal_auth, expected):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="invalid internal token",
        )
