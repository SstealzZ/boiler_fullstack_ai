"""HTTP route groups for the back_ai service."""

from back_ai.routers import completions, diagnostics, embeddings, health

__all__ = ["completions", "diagnostics", "embeddings", "health"]
