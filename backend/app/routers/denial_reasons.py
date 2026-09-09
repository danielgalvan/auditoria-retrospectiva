from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

from app.models.denial_reasons import (
    denial_reasons,
    sync_tasy_denial_reasons,
    update_denial_reason,
)

router = APIRouter(prefix="/audits", tags=["Auditorias"])


class DenialReasonPayload(BaseModel):
    ds_motivo: str
    ie_ativo: str


@router.get("/denial-reasons")
def get_denial_reasons(
    connection: str = Query(...),
    active_only: bool = False,
    described_only: bool = False,
):
    return [
        reason
        for reason in denial_reasons
        if (not active_only or reason["ie_ativo"] == "1")
        and (not described_only or bool(reason["ds_motivo"].strip()))
    ]


@router.post("/denial-reasons/sync-tasy")
def sync_denial_reasons_from_tasy(connection: str = Query(...)):
    return sync_tasy_denial_reasons()


@router.put("/denial-reasons/{nr_sequencia}")
def update_denial_reason_item(
    nr_sequencia: int, payload: DenialReasonPayload, connection: str = Query(...)
):
    reason = update_denial_reason(nr_sequencia, payload.model_dump())
    if reason is None:
        raise HTTPException(status_code=404, detail="Motivo de glosa não encontrado")
    return reason
