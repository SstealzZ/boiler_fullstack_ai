"""Optional langgraph-backed agent (requires the ``agents`` extras).

This package is imported only when langgraph is installed; the seam factory in
``back_ai.agents.runner`` falls back to the stub otherwise.
"""
