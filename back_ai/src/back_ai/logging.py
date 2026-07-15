"""Structured logging setup (loguru) configured once at startup."""

import logging
import sys
from types import FrameType

from loguru import logger

from back_ai.config import get_settings


class InterceptHandler(logging.Handler):
    """Forward stdlib logging records to the loguru sink."""

    def emit(self, record: logging.LogRecord) -> None:
        try:
            level: str | int = logger.level(record.levelname).name
        except ValueError:
            level = record.levelno
        frame: FrameType | None = logging.currentframe()
        depth = 2
        while frame is not None and frame.f_code.co_filename == logging.__file__:
            frame = frame.f_back
            depth += 1
        logger.opt(depth=depth, exception=record.exc_info).log(level, record.getMessage())


def setup_logging() -> None:
    """Configure loguru as the single sink and intercept uvicorn/sqlalchemy logs.

    Must run once at startup (FastAPI lifespan) so uvicorn's loggers are captured.
    """
    log_level = get_settings().log_level.upper()
    logger.remove()
    logger.add(sys.stderr, level=log_level, backtrace=False, diagnose=False)
    logging.basicConfig(handlers=[InterceptHandler()], level=0, force=True)
    for name in ("uvicorn", "uvicorn.error", "uvicorn.access", "sqlalchemy.engine"):
        module_logger = logging.getLogger(name)
        module_logger.handlers = [InterceptHandler()]
        module_logger.propagate = False
