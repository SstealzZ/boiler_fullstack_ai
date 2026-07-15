"""Request and response schemas for the AI completion endpoint."""

from typing import Literal

from pydantic import BaseModel, Field


class Message(BaseModel):
    """A single OpenAI-format message."""

    role: Literal["system", "user", "assistant", "tool"]
    content: str


class CompletionRequest(BaseModel):
    """Body for POST /ai/completions and POST /ai/completions/sync.

    Use /ai/completions for token streaming (SSE) and /ai/completions/sync for
    a single JSON response.
    """

    messages: list[Message] = Field(min_length=1)
    model: str | None = None
    temperature: float | None = Field(default=None, ge=0.0, le=2.0)


class CompletionResponse(BaseModel):
    """Non-streaming completion result."""

    content: str
    model: str
