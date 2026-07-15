"""Agent execution seam. The default core never imports langgraph.

Implement this Protocol to add a langgraph/deepagents-backed agent behind the
same interface; the lean OpenAI-compatible service keeps working unchanged.
"""

from typing import Any, Protocol, runtime_checkable


@runtime_checkable
class AgentRunner(Protocol):
    """Interface every agent backend must satisfy.

    Implementations live in ``back_ai.agents_langgraph`` and are loaded only
    when the optional ``agents`` extras are installed.
    """

    async def run(self, thread_id: str, user_input: str) -> dict[str, Any]:
        """Run one turn of the agent for the given thread.

        Args:
            thread_id: Persistence key (maps to a langgraph thread_id).
            user_input: The user message.

        Returns:
            An envelope with the agent reply and any metadata.
        """
        ...
