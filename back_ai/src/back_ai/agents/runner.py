"""Resolve the active AgentRunner.

The default returns the lean stub (no langgraph). When the ``agents`` extras are
installed, ``back_ai.agents_langgraph.adapter.build_runner`` returns the
langgraph-backed runner instead.
"""

from importlib import import_module
from typing import cast

from back_ai.agents.base import AgentRunner


def get_agent_runner() -> AgentRunner:
    """Return the configured agent runner.

    Returns:
        The lean stub by default; the langgraph adapter when its extras are
        installed.
    """
    try:
        module = import_module("back_ai.agents_langgraph.adapter")
    except ImportError:
        module = import_module("back_ai.agents.stub")
    return cast("AgentRunner", module.build_runner())
