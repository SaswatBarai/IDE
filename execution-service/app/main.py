"""FastAPI application factory for the execution (compute) service."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.api.execution import router as execution_router
from app.config.settings import Settings, get_settings
from app.core.logging import configure_logging
from app.services.execution_service import ExecutionError, ExecutionManager
from app.services.process_manager import ProcessManager
from app.services.sandbox import create_sandboxes

logger = logging.getLogger(__name__)


def _error(status: int, code: str, message: str, headers: dict[str, str] | None = None) -> JSONResponse:
    return JSONResponse(status_code=status, content={"error": {"code": code, "message": message}}, headers=headers)


def create_app(settings: Settings | None = None, manager: ExecutionManager | None = None) -> FastAPI:
    settings = settings or get_settings()
    configure_logging()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        if app.state.manager is None:
            app.state.manager = ExecutionManager(settings, create_sandboxes(settings, ProcessManager()))
        app.state.manager.startup()
        if settings.internal_token is None:
            logger.warning("security.no_internal_token", extra={"detail": "EXEC_INTERNAL_TOKEN is not set (development only)"})
        logger.info("service.started", extra={"sandbox": settings.sandbox,
                                             "dockerLanguages": sorted(settings.docker_language_ids),
                                             "isolated": settings.is_isolated,
                                             "environment": settings.environment})
        yield

    dev = settings.environment == "development"
    app = FastAPI(
        title="Execution Service",
        version="1.0.0",
        lifespan=lifespan,
        docs_url="/docs" if dev else None,
        redoc_url=None,
        openapi_url="/openapi.json" if dev else None,
    )
    app.state.manager = manager
    app.state.settings = settings
    app.include_router(execution_router)

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.exception_handler(RequestValidationError)
    async def on_validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        # Report which fields are wrong, never echo the submitted values.
        fields = sorted({".".join(str(p) for p in err["loc"] if p != "body") for err in exc.errors()})
        return _error(400, "INVALID_REQUEST", f"Invalid request: {', '.join(fields) or 'body'}.")

    @app.exception_handler(ExecutionError)
    async def on_execution_error(_: Request, exc: ExecutionError) -> JSONResponse:
        # Only transient capacity problems are worth retrying.
        headers = {"Retry-After": "5"} if exc.code == "EXECUTION_BUSY" else None
        return _error(exc.status_code, exc.code, str(exc), headers)

    @app.exception_handler(HTTPException)
    async def on_http_error(_: Request, exc: HTTPException) -> JSONResponse:
        codes = {401: "UNAUTHORIZED", 404: "NOT_FOUND", 405: "METHOD_NOT_ALLOWED"}
        return _error(exc.status_code, codes.get(exc.status_code, "HTTP_ERROR"), str(exc.detail))

    @app.exception_handler(Exception)
    async def on_unhandled(_: Request, exc: Exception) -> JSONResponse:
        logger.exception("request.unhandled_error")
        return _error(500, "SYSTEM_ERROR", "An internal error occurred.")

    return app


app = create_app()
