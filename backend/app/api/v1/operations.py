"""Authenticated recovery lookup; never restarts an ambiguous provider request."""

from typing import Literal

from fastapi import APIRouter, Depends, Path
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ...db.models import User
from ...db.session import get_db
from ...services.operation_service import OperationService
from ..deps import get_current_user

router = APIRouter(prefix="/generation-requests", tags=["articles"])


class OperationOut(BaseModel):
    request_key: str
    kind: str
    status: Literal["processing", "completed", "failed", "interrupted"]
    article_id: int | None
    result_version: int | None
    error_code: str | None
    deadline_at: str


class AllowanceOut(BaseModel):
    daily_limit: int
    left: int
    resets_at: str


@router.get("/allowance", response_model=AllowanceOut,
            summary="Drafts and rewrites left today")
def get_allowance(
    db: Session = Depends(get_db), current_user: User = Depends(get_current_user),
) -> AllowanceOut:
    limit, left, resets_at = OperationService(db).allowance(current_user.id)
    return AllowanceOut(daily_limit=limit, left=left, resets_at=resets_at.isoformat() + "Z")


@router.get("/{request_key}", response_model=OperationOut)
def get_operation(
    request_key: str = Path(pattern=r"^[A-Za-z0-9_-]{16,64}$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> OperationOut:
    operation = OperationService(db).find(current_user.id, request_key)
    return OperationOut(
        request_key=operation.request_key, kind=operation.kind, status=operation.status,
        article_id=operation.article_id, result_version=operation.result_version,
        error_code=operation.error_code, deadline_at=operation.deadline_at.isoformat() + "Z",
    )
