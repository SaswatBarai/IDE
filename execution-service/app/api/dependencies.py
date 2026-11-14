from __future__ import annotations

import hmac

from fastapi import Header, HTTPException, Request

from app.config.settings import Settings
from app.services.execution_service import ExecutionManager


def require_internal_token(request: Request, x_internal_token: str | None = Header(default=None)) -> None:
    """Only the Express application layer may call this service."""
    settings: Settings = request.app.state.settings
    expected = settings.internal_token
    if expected is None:
        return  # development without a token configured (a warning is logged at startup)
    if x_internal_token is None or not hmac.compare_digest(x_internal_token, expected.get_secret_value()):
        raise HTTPException(status_code=401, detail="Unauthorized")


def get_manager(request: Request) -> ExecutionManager:
    return request.app.state.manager
