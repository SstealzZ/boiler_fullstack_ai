"""Shared FastAPI dependency aliases."""

from typing import Annotated

from fastapi import Depends
from openai import AsyncOpenAI

from back_ai.services.llm import get_ai_client

AiClientDep = Annotated[AsyncOpenAI, Depends(get_ai_client)]
