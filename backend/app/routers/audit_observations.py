from fastapi import APIRouter, Depends, HTTPException, Query

from app.auth import require_authenticated_connection
from app.schemas.audit_observations import AuditObservationPayload
from app.services.audit_observations_data import (
    create_account_observation,
    create_audit_observation,
    delete_account_observation,
    delete_audit_observation,
    get_audit_observations,
    update_account_observation,
    update_audit_observation,
)
from app.services.audit_editability import (
    AuditReadOnlyError,
    ensure_audit_editable,
    get_start_analysis_decision,
)
from app.services.user_connection import get_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


def _ensure_editable(connection, audit_number, session):
    try:
        ensure_audit_editable(
            connection,
            audit_number,
            session["username"],
            get_start_analysis_decision(session, audit_number),
        )
    except AuditReadOnlyError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error


@router.get("/{audit_number}/observations")
def get_observations(
    audit_number: int,
    nr_seq_conta: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    db_connection = get_user_connection(connection, session)
    try:
        return get_audit_observations(db_connection, audit_number, nr_seq_conta)
    finally:
        db_connection.close()


def _scope_action(scope, audit_number, account_number, audit_action, account_action):
    if scope == "audit":
        return audit_action, audit_number
    if scope == "account":
        return account_action, account_number
    raise HTTPException(status_code=422, detail="Escopo de observação inválido.")


@router.post("/{audit_number}/observations/{scope}")
def create_observation(
    audit_number: int,
    scope: str,
    payload: AuditObservationPayload,
    nr_seq_conta: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    action, scope_value = _scope_action(
        scope,
        audit_number,
        nr_seq_conta,
        create_audit_observation,
        create_account_observation,
    )
    db_connection = get_user_connection(connection, session)
    try:
        _ensure_editable(db_connection, audit_number, session)
        return {
            "sequence": action(
                db_connection, scope_value, payload.observation, session["username"]
            )
        }
    finally:
        db_connection.close()


@router.put("/{audit_number}/observations/{scope}/{sequence}")
def update_observation(
    audit_number: int,
    scope: str,
    sequence: int,
    payload: AuditObservationPayload,
    nr_seq_conta: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    action, scope_value = _scope_action(
        scope,
        audit_number,
        nr_seq_conta,
        update_audit_observation,
        update_account_observation,
    )
    db_connection = get_user_connection(connection, session)
    try:
        _ensure_editable(db_connection, audit_number, session)
        try:
            action(
                db_connection,
                scope_value,
                sequence,
                payload.observation,
                session["username"],
            )
        except ValueError as error:
            raise HTTPException(status_code=404, detail=str(error)) from error
        return {"sequence": sequence, "updated": True}
    finally:
        db_connection.close()


@router.delete("/{audit_number}/observations/{scope}/{sequence}")
def delete_observation(
    audit_number: int,
    scope: str,
    sequence: int,
    nr_seq_conta: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    action, scope_value = _scope_action(
        scope,
        audit_number,
        nr_seq_conta,
        delete_audit_observation,
        delete_account_observation,
    )
    db_connection = get_user_connection(connection, session)
    try:
        _ensure_editable(db_connection, audit_number, session)
        try:
            action(db_connection, scope_value, sequence)
        except ValueError as error:
            raise HTTPException(status_code=404, detail=str(error)) from error
        return {"sequence": sequence, "deleted": True}
    finally:
        db_connection.close()
