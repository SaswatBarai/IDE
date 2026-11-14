"""Internal execution API. Not exposed to browsers — only Express calls it."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.models.execution import ExecutionRequest, ExecutionResult, RuntimesResponse
from app.services.execution_service import ExecutionManager

from .dependencies import get_manager, require_internal_token

router = APIRouter(prefix="/internal/v1", dependencies=[Depends(require_internal_token)])


@router.post("/executions", response_model=ExecutionResult, response_model_by_alias=True)
def run_execution(request: ExecutionRequest, manager: ExecutionManager = Depends(get_manager)) -> ExecutionResult:
    # Sync endpoint: FastAPI runs it in a worker thread, so blocking process
    # handling never stalls the event loop. Concurrency is bounded inside the manager.
    return manager.execute(request)


@router.get("/runtimes", response_model=RuntimesResponse, response_model_by_alias=True)
def runtimes(manager: ExecutionManager = Depends(get_manager)) -> RuntimesResponse:
    return manager.runtimes()
