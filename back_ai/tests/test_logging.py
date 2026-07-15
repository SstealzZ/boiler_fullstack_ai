"""Logging setup tests."""

from back_ai.logging import setup_logging


def test_setup_logging_runs_without_error() -> None:
    """setup_logging configures loguru and intercepts uvicorn loggers cleanly."""
    setup_logging()
