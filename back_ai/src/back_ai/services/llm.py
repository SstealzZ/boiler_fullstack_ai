"""OpenAI-compatible async LLM and embeddings client.

A single ``AsyncOpenAI`` client targets OpenAI, Ollama, vLLM, Groq, Together, or
Mistral: switching provider is done solely via ``AI_BASE_URL`` + ``AI_API_KEY``.
"""

from collections.abc import AsyncIterator
from functools import lru_cache
from typing import cast

from openai import AsyncOpenAI
from openai.types.chat import ChatCompletionMessageParam

from back_ai.config import get_settings


@lru_cache(maxsize=1)
def get_ai_client() -> AsyncOpenAI:
    """Build the singleton OpenAI-compatible async client.

    Returns:
        A configured ``AsyncOpenAI`` targeting any OpenAI-compatible endpoint.
    """
    settings = get_settings()
    return AsyncOpenAI(
        base_url=settings.ai_base_url,
        api_key=settings.ai_api_key,
        timeout=settings.ai_timeout,
    )


async def stream_completion(
    client: AsyncOpenAI,
    messages: list[dict[str, str]],
    model: str,
    temperature: float | None,
) -> AsyncIterator[str]:
    """Yield assistant token deltas from a streaming completion.

    Args:
        client: An OpenAI-compatible async client.
        messages: OpenAI-format message dicts.
        model: The model id to call.
        temperature: Optional sampling temperature.

    Yields:
        Non-empty content delta strings.
    """
    typed_messages = cast("list[ChatCompletionMessageParam]", messages)
    response = await client.chat.completions.create(
        model=model,
        messages=typed_messages,
        temperature=temperature,
        stream=True,
    )
    async with response:
        async for chunk in response:
            if not chunk.choices:
                continue
            content = chunk.choices[0].delta.content
            if content:
                yield content


async def complete(
    client: AsyncOpenAI,
    messages: list[dict[str, str]],
    model: str,
    temperature: float | None,
) -> str:
    """Return the full assistant message for a non-streaming completion.

    Args:
        client: An OpenAI-compatible async client.
        messages: OpenAI-format message dicts.
        model: The model id to call.
        temperature: Optional sampling temperature.

    Returns:
        The assistant message content (empty string when absent).
    """
    typed_messages = cast("list[ChatCompletionMessageParam]", messages)
    response = await client.chat.completions.create(
        model=model,
        messages=typed_messages,
        temperature=temperature,
        stream=False,
    )
    return response.choices[0].message.content or ""


async def embed(client: AsyncOpenAI, text: str, model: str) -> list[float]:
    """Generate an embedding vector via the same OpenAI-compatible endpoint.

    Args:
        client: An OpenAI-compatible async client.
        text: The text to embed.
        model: The embedding model id.

    Returns:
        The embedding vector.
    """
    response = await client.embeddings.create(model=model, input=text)
    return response.data[0].embedding
