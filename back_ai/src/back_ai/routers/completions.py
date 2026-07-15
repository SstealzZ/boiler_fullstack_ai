"""AI completion endpoints: streaming (SSE) and synchronous (JSON)."""

from collections.abc import AsyncIterator

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.sse import EventSourceResponse, ServerSentEvent
from openai import (
    APIConnectionError,
    APIError,
    APITimeoutError,
    AuthenticationError,
    RateLimitError,
)

from back_ai.config import get_settings
from back_ai.deps import AiClientDep
from back_ai.schemas.completions import CompletionRequest, CompletionResponse
from back_ai.security import require_internal_token
from back_ai.services.llm import complete, stream_completion

router = APIRouter(
    prefix="/ai",
    tags=["ai"],
    dependencies=[Depends(require_internal_token)],
)

_DISCONNECT_CHECK_EVERY = 8


def _sse_error(message: str, code: str) -> ServerSentEvent:
    """Build a terminal SSE error event."""
    return ServerSentEvent(data={"message": message, "code": code}, event="error")


@router.post("/completions", response_class=EventSourceResponse)
async def completion_stream(
    req: CompletionRequest,
    request: Request,
    client: AiClientDep,
) -> AsyncIterator[ServerSentEvent]:
    """Stream an OpenAI-compatible completion as Server-Sent Events.

    The handler is an async generator; FastAPI serializes each yielded
    ``ServerSentEvent`` because of the ``response_class=EventSourceResponse``
    marker.
    """
    settings = get_settings()
    model = req.model or settings.ai_model
    messages = [message.model_dump() for message in req.messages]
    index = 0
    try:
        async for token in stream_completion(client, messages, model, req.temperature):
            if index % _DISCONNECT_CHECK_EVERY == 0 and await request.is_disconnected():
                return
            yield ServerSentEvent(data={"content": token}, event="token")
            index += 1
        yield ServerSentEvent(data={}, event="done")
    except APITimeoutError:
        yield _sse_error("model request timed out", "timeout")
    except APIConnectionError:
        yield _sse_error("could not reach model endpoint", "connection_error")
    except RateLimitError:
        yield _sse_error("rate limit exceeded", "rate_limit")
    except AuthenticationError:
        yield _sse_error("invalid api key", "auth_error")
    except APIError as exc:
        yield _sse_error(str(exc) or "model error", "api_error")


@router.post("/completions/sync", response_model=CompletionResponse)
async def completion_sync(req: CompletionRequest, client: AiClientDep) -> CompletionResponse:
    """Return a non-streaming completion as JSON."""
    settings = get_settings()
    model = req.model or settings.ai_model
    messages = [message.model_dump() for message in req.messages]
    try:
        content = await complete(client, messages, model, req.temperature)
    except APIError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc) or "model error",
        ) from exc
    return CompletionResponse(content=content, model=model)
