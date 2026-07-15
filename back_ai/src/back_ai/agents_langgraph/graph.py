"""Build the langgraph StateGraph (requires the ``agents`` extras).

Top-level ``langgraph`` import makes this module fail to import when the extras
are absent, which is what routes the seam factory to the stub.
"""

from typing import Any, TypedDict

from langgraph.graph import START, StateGraph


class AgentState(TypedDict, total=False):
    """State shared across graph nodes."""

    messages: list[dict[str, str]]


def _call_model(state: AgentState) -> dict[str, Any]:
    """Model node placeholder: wire your chat model and tools here."""
    return {"messages": state.get("messages", [])}


def build_graph() -> Any:
    """Construct and return the uncompiled StateGraph."""
    builder: StateGraph = StateGraph(AgentState)
    builder.add_node("model", _call_model)
    builder.add_edge(START, "model")
    return builder
