"""Optional langgraph-backed AgentRunner (requires the ``agents`` extras).

Importing this module pulls in ``graph`` and ``checkpointer``, which import
``langgraph`` at top level; when the extras are absent that raises ImportError
and the seam factory falls back to the stub.
"""

from typing import Any

from back_ai.agents.base import AgentRunner
from back_ai.agents_langgraph.checkpointer import build_checkpointer
from back_ai.agents_langgraph.graph import build_graph


class LangGraphAgentRunner:
    """AgentRunner backed by a langgraph StateGraph + Postgres checkpointer."""

    def __init__(self) -> None:
        self._checkpointer = build_checkpointer()
        self._graph = build_graph().compile(checkpointer=self._checkpointer)

    async def run(self, thread_id: str, user_input: str) -> dict[str, Any]:
        """Invoke the compiled graph for one turn.

        Args:
            thread_id: langgraph thread_id (persistence key).
            user_input: The user message.

        Returns:
            A reply envelope projected from the graph's final state.
        """
        config = {"configurable": {"thread_id": thread_id}}
        state = await self._graph.ainvoke(
            {"messages": [{"role": "user", "content": user_input}]},
            config,
        )
        messages: list[Any] = state.get("messages", [])
        last = messages[-1] if messages else None
        if isinstance(last, dict):
            reply = last.get("content", "")
        else:
            reply = getattr(last, "content", "") or ""
        return {"engine": "langgraph", "reply": reply, "thread_id": thread_id}


def build_runner() -> AgentRunner:
    """Construct the langgraph-backed runner (requires the ``agents`` extras)."""
    return LangGraphAgentRunner()
