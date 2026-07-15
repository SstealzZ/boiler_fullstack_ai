"""Response schema for the AI internal-health (liveness) endpoint."""

from pydantic import BaseModel


class AiHealthResponse(BaseModel):
    """back_ai liveness plus the provider target it is configured to call.

    Returned by GET /ai/health. Does NOT call the LLM provider: it only confirms
    the service is up and the internal token is valid, and surfaces the provider
    endpoint + default model from configuration.
    """

    status: str
    version: str
    provider_base_url: str
    default_model: str
