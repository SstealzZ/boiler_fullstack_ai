"""Default AgentRunner: a lean stub that does not require langgraph."""

from typing import Any


class StubAgentRunner:
    """Placeholder agent runner returned when the ``agents`` extras are absent.

    Install with ``pip install -e ".[agents]"`` and implement
    ``back_ai.agents_langgraph.adapter`` to enable a real agent.
    """

    async def run(self, thread_id: str, user_input: str) -> dict[str, Any]:
        """Return a marker envelope indicating the agent backend is inactive.

        Args:
            thread_id: Persistence key (unused by the stub).
            user_input: The user message (unused by the stub).

        Returns:
            A stub envelope with an empty reply.
        """
        return {"engine": "stub", "reply": "", "thread_id": thread_id, "input": user_input}


def build_runner() -> StubAgentRunner:
    """Construct the default stub runner."""
    return StubAgentRunner()
