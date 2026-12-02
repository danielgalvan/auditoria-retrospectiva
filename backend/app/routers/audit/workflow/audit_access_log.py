"""Endpoints para iniciar, manter e encerrar o log de acesso à análise."""

import logging
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query

from app.security.session import require_authenticated_connection
from app.services.audit.items.audit_group_access import profile_can_edit_audits
from app.services.audit.workflow.audit_access_logging import (
    end_audit_access,
    get_session_audit_access_record,
    heartbeat_audit_access,
    start_audit_access,
)
from app.services.audit.workflow.audit_editability import (
    get_audit_editability,
    get_start_analysis_decision,
)
from app.services.auth.session.user_connection import managed_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)

_LOGGER = logging.getLogger(__name__)


@router.post("/{audit_number}/access-log/entry")
def enter_audit_access(
    audit_number: int,
    access_type: Literal["A", "V"] = Query(...),
    client_id: str = Query(..., min_length=8, max_length=128),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Grava E após a decisão de edição ou visualização estar definida."""
    with managed_user_connection(connection, session) as db_connection:
        try:
            decision = get_start_analysis_decision(session, audit_number)
            editability = get_audit_editability(
                db_connection,
                audit_number,
                session.get("username"),
                decision,
            )
            if access_type == "A":
                if not profile_can_edit_audits(
                    db_connection, session.get("profile_role")
                ):
                    raise HTTPException(
                        status_code=403,
                        detail="O papel Visualização permite apenas consultar auditorias.",
                    )
                if editability["readOnly"]:
                    raise HTTPException(
                        status_code=409,
                        detail=editability.get("message")
                        or "Esta análise não está disponível para edição.",
                    )
                if editability["requiresStartConfirmation"] and decision != "started":
                    raise HTTPException(
                        status_code=409,
                        detail="Confirme o início da análise antes de registrar o acesso.",
                    )

            return start_audit_access(
                db_connection,
                session,
                audit_number,
                access_type,
                editability.get("responsibleGroup"),
                client_id,
            )
        except HTTPException:
            raise
        except Exception as error:
            _LOGGER.exception(
                "Falha ao registrar acesso à análise no Tasy "
                "(auditoria=%s, tipo=%s, conexão=%s)",
                audit_number,
                access_type,
                connection,
            )
            raise HTTPException(
                status_code=502,
                detail="Não foi possível registrar o acesso à análise no Tasy.",
            ) from error


@router.post("/{audit_number}/access-log/heartbeat")
def refresh_audit_access_presence(
    audit_number: int,
    client_id: str = Query(..., min_length=8, max_length=128),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Atualiza a presença local; só acessa o Oracle se precisar reabrir o log."""
    return heartbeat_audit_access(session, audit_number, client_id)


@router.post("/{audit_number}/access-log/exit")
def exit_audit_access(
    audit_number: int,
    client_id: str = Query(..., min_length=8, max_length=128),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Grava S com o grupo e o tipo usados na entrada da análise."""
    record = get_session_audit_access_record(session, audit_number, client_id)
    if not record:
        return {"closed": False}

    with managed_user_connection(connection, session) as db_connection:
        try:
            return end_audit_access(db_connection, session, audit_number, client_id)
        except Exception as error:
            raise HTTPException(
                status_code=502,
                detail="Não foi possível encerrar o acesso à análise no Tasy.",
            ) from error
