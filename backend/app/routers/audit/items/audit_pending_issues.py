"""Rotas do ciclo de vida das pendências dos itens da auditoria."""

from fastapi import APIRouter, Depends, HTTPException, Query, Response

from app.schemas.audit.pending_issues import (
    PendingIssueCreate,
    PendingIssueResolution,
    PendingIssueUpdate,
)
from app.security.session import require_authenticated_connection
from app.security.auditor_roles import require_audit_edit_access
from app.services.audit.pending_issues.pending_issue_rules import is_audit_finalized
from app.services.audit.pending_issues.pending_issues_data import (
    PendingIssueDataError,
    create_pending_issue,
    delete_pending_issue,
    get_pending_issues,
    set_pending_issue_resolved,
    update_pending_issue,
)
from app.services.audit.workflow.audit_editability import get_audit_editability
from app.services.auth.session.user_connection import get_user_connection
from app.services.observability.audit_event_logging import record_audit_event

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


def _ensure_audit_open(connection, audit_number: int, username: str) -> None:
    editability = _get_audit_editability(connection, audit_number, username)
    if is_audit_finalized(editability):
        raise HTTPException(
            status_code=409,
            detail="A auditoria foi finalizada e suas pendências não podem mais ser alteradas.",
        )


def _get_audit_editability(connection, audit_number: int, username: str) -> dict:
    editability = get_audit_editability(connection, audit_number, username)
    if not editability.get("statusCode"):
        raise HTTPException(status_code=404, detail="Auditoria não encontrada.")
    return editability


def _raise_data_error(error: PendingIssueDataError) -> None:
    raise HTTPException(status_code=error.status_code, detail=str(error)) from error


@router.get("/{audit_number}/pending-issues")
def list_pending_issues(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        editability = _get_audit_editability(
            db_connection, audit_number, session.get("username")
        )
        return {
            "items": get_pending_issues(db_connection, audit_number),
            "isFinalized": is_audit_finalized(editability),
        }
    finally:
        db_connection.close()


@router.post(
    "/{audit_number}/pending-issues",
    status_code=201,
    dependencies=[Depends(require_audit_edit_access)],
)
def create_issue(
    audit_number: int,
    payload: PendingIssueCreate,
    nr_seq_conta: int = Query(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    username = str(session.get("username") or "").strip()
    try:
        _ensure_audit_open(db_connection, audit_number, username)
        if bool(payload.nr_seq_conta_proc) == bool(payload.nr_seq_conta_mat):
            raise HTTPException(
                status_code=422,
                detail="O item precisa ser identificado como procedimento ou material.",
            )
        if payload.nr_seq_proc_partic and not payload.nr_seq_conta_proc:
            raise HTTPException(
                status_code=422,
                detail="Participante exige o procedimento pai do item.",
            )
        try:
            issue_id = create_pending_issue(
                db_connection,
                audit_number,
                nr_seq_conta,
                payload.nr_seq_conta_proc,
                payload.nr_seq_conta_mat,
                payload.nr_seq_proc_partic,
                payload.titulo.strip(),
                payload.texto.strip(),
                username,
            )
        except PendingIssueDataError as error:
            _raise_data_error(error)
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="audit_pending_issue_created",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="AUDIT_PENDING_ISSUE",
            resource_id=issue_id,
            http_method="POST",
            endpoint="/audits/{audit_number}/pending-issues",
            http_status=201,
        )
        return {"id": issue_id, "created": True}
    finally:
        db_connection.close()


@router.put(
    "/{audit_number}/pending-issues/{issue_id}",
    dependencies=[Depends(require_audit_edit_access)],
)
def update_issue(
    audit_number: int,
    issue_id: int,
    payload: PendingIssueUpdate,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    username = str(session.get("username") or "").strip()
    try:
        _ensure_audit_open(db_connection, audit_number, username)
        try:
            update_pending_issue(
                db_connection,
                audit_number,
                issue_id,
                payload.titulo.strip(),
                payload.texto.strip(),
                username,
            )
        except PendingIssueDataError as error:
            _raise_data_error(error)
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="audit_pending_issue_updated",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="AUDIT_PENDING_ISSUE",
            resource_id=issue_id,
            http_method="PUT",
            endpoint="/audits/{audit_number}/pending-issues/{issue_id}",
            http_status=200,
            details={"changed_fields": ["title", "text"]},
        )
        return {"id": issue_id, "updated": True}
    finally:
        db_connection.close()


@router.patch(
    "/{audit_number}/pending-issues/{issue_id}/resolution",
    dependencies=[Depends(require_audit_edit_access)],
)
def set_issue_resolution(
    audit_number: int,
    issue_id: int,
    payload: PendingIssueResolution,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    username = str(session.get("username") or "").strip()
    try:
        _ensure_audit_open(db_connection, audit_number, username)
        try:
            set_pending_issue_resolved(
                db_connection, audit_number, issue_id, payload.resolvida, username
            )
        except PendingIssueDataError as error:
            _raise_data_error(error)
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="audit_pending_issue_resolved"
            if payload.resolvida
            else "audit_pending_issue_reopened",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="AUDIT_PENDING_ISSUE",
            resource_id=issue_id,
            http_method="PATCH",
            endpoint="/audits/{audit_number}/pending-issues/{issue_id}/resolution",
            http_status=200,
            details={"resolved": payload.resolvida},
        )
        return {"id": issue_id, "resolved": payload.resolvida}
    finally:
        db_connection.close()


@router.delete(
    "/{audit_number}/pending-issues/{issue_id}",
    status_code=204,
    dependencies=[Depends(require_audit_edit_access)],
)
def delete_issue(
    audit_number: int,
    issue_id: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    username = str(session.get("username") or "").strip()
    try:
        _ensure_audit_open(db_connection, audit_number, username)
        try:
            delete_pending_issue(db_connection, audit_number, issue_id, username)
        except PendingIssueDataError as error:
            _raise_data_error(error)
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="audit_pending_issue_deleted",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="AUDIT_PENDING_ISSUE",
            resource_id=issue_id,
            http_method="DELETE",
            endpoint="/audits/{audit_number}/pending-issues/{issue_id}",
            http_status=204,
        )
        return Response(status_code=204)
    finally:
        db_connection.close()
