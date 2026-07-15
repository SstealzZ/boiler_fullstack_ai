"""AI completion endpoint tests (streaming SSE + sync JSON)."""

from __future__ import annotations

import json
from typing import Any

from httpx import AsyncClient


def parse_sse(raw_lines: list[str]) -> list[dict[str, Any]]:
    """Parse SSE wire lines into a list of {event, data} dicts."""
    events: list[dict[str, Any]] = []
    event_type: str | None = None
    data_buffer: list[str] = []
    for line in raw_lines:
        if line.startswith("event:"):
            event_type = line[len("event:") :].strip()
        elif line.startswith("data:"):
            data_buffer.append(line[len("data:") :].strip())
        elif line == "":
            if event_type is not None:
                payload = "".join(data_buffer)
                data = json.loads(payload) if payload else {}
                events.append({"event": event_type, "data": data})
            event_type = None
            data_buffer = []
    return events


async def test_completion_sync_returns_content(client: AsyncClient) -> None:
    """POST /ai/completions/sync returns the assistant content."""
    response = await client.post(
        "/ai/completions/sync",
        json={"messages": [{"role": "user", "content": "hi"}]},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["content"] == "Hello world"
    assert body["model"] == "llama3.1"


async def test_completion_sync_rejects_empty_messages(client: AsyncClient) -> None:
    """POST /ai/completions/sync rejects an empty messages list."""
    response = await client.post("/ai/completions/sync", json={"messages": []})
    assert response.status_code == 422


async def test_completion_stream_yields_token_then_done(client: AsyncClient) -> None:
    """POST /ai/completions streams token events followed by a done event."""
    async with client.stream(
        "POST",
        "/ai/completions",
        json={"messages": [{"role": "user", "content": "hi"}]},
    ) as response:
        assert response.status_code == 200
        lines = [line async for line in response.aiter_lines()]
    events = parse_sse(lines)
    tokens = [event["data"]["content"] for event in events if event["event"] == "token"]
    assert "".join(tokens) == "Hello world"
    assert any(event["event"] == "done" for event in events)


async def test_completion_stream_is_valid_sse_wire_format(client: AsyncClient) -> None:
    """The streamed body contains well-formed SSE event frames."""
    async with client.stream(
        "POST",
        "/ai/completions",
        json={"messages": [{"role": "user", "content": "hi"}]},
    ) as response:
        text = await response.aread()
    body = text.decode()
    assert "event: token" in body
    assert "event: done" in body
    for frame in body.split("\n\n"):
        if frame.startswith("event: token"):
            assert json.loads(frame.split("data:", 1)[1].strip())["content"]
