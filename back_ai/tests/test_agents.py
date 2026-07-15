"""Agent seam tests (default path: stub, no langgraph installed)."""

from back_ai.agents import AgentRunner, get_agent_runner


async def test_default_runner_is_stub() -> None:
    """Without the agents extras the runner is the stub."""
    runner = get_agent_runner()
    assert isinstance(runner, AgentRunner)
    result = await runner.run("thread-1", "hi")
    assert result["engine"] == "stub"
    assert result["thread_id"] == "thread-1"
