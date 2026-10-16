from fastapi import APIRouter, Depends, HTTPException, Query

from app.security.session import require_authenticated_connection
from app.security.auditor_roles import require_audit_edit_access
from app.schemas.audit.audit_observations import AuditObservationPayload
from app.services.audit.occurrences.audit_observations_data import (
    create_account_observation,
    create_audit_observation,
    delete_account_observation,
    delete_audit_observation,
    get_audit_observations,
    update_account_observation,
    update_audit_observation,
)
from app.security.audit_permissions import ensure_audit_route_editable
from app.services.auth.session.user_connection import get_user_connection
from app.services.observability.audit_event_logging import record_audit_event

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


@router.get("/{audit_number}/observations")
def get_observations(
    audit_number: int,
    nr_seq_conta: int | None = Query(default=None, ge=1),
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
        if account_number is None:
            raise HTTPException(
                status_code=422,
                detail="A conta é obrigatória para observações da conta.",
            )
        return account_action, account_number
    raise HTTPException(status_code=422, detail="Escopo de observação inválido.")


@router.post(
    "/{audit_number}/observations/{scope}",
    dependencies=[Depends(require_audit_edit_access)],
)
def create_observation(
    audit_number: int,
    scope: str,
    payload: AuditObservationPayload,
    nr_seq_conta: int | None = Query(default=None, ge=1),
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
        ensure_audit_route_editable(db_connection, audit_number, session)
        sequence = action(
            db_connection, scope_value, payload.observation, session["username"]
        )
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action=(
                "audit_observation_created"
                if scope == "audit"
                else "account_observation_created"
            ),
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="AUDIT_OBSERVATION" if scope == "audit" else "ACCOUNT_OBSERVATION",
            resource_id=sequence,
            http_method="POST",
            endpoint="/audits/{audit_number}/observations/{scope}",
            http_status=200,
        )
        return {
            "sequence": sequence
        }
    finally:
        db_connection.close()


@router.put(
    "/{audit_number}/observations/{scope}/{sequence}",
    dependencies=[Depends(require_audit_edit_access)],
)
def update_observation(
    audit_number: int,
    scope: str,
    sequence: int,
    payload: AuditObservationPayload,
    nr_seq_conta: int | None = Query(default=None, ge=1),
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
        ensure_audit_route_editable(db_connection, audit_number, session)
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
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action=(
                "audit_observation_updated"
                if scope == "audit"
                else "account_observation_updated"
            ),
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="AUDIT_OBSERVATION" if scope == "audit" else "ACCOUNT_OBSERVATION",
            resource_id=sequence,
            http_method="PUT",
            endpoint="/audits/{audit_number}/observations/{scope}/{sequence}",
            http_status=200,
            details={"changed_fields": ["observation_text"]},
        )
        return {"sequence": sequence, "updated": True}
    finally:
        db_connection.close()


@router.delete(
    "/{audit_number}/observations/{scope}/{sequence}",
    dependencies=[Depends(require_audit_edit_access)],
)
def delete_observation(
    audit_number: int,
    scope: str,
    sequence: int,
    nr_seq_conta: int | None = Query(default=None, ge=1),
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
        ensure_audit_route_editable(db_connection, audit_number, session)
        try:
            action(db_connection, scope_value, sequence)
        except ValueError as error:
            raise HTTPException(status_code=404, detail=str(error)) from error
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action=(
                "audit_observation_deleted"
                if scope == "audit"
                else "account_observation_deleted"
            ),
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="AUDIT_OBSERVATION" if scope == "audit" else "ACCOUNT_OBSERVATION",
            resource_id=sequence,
            http_method="DELETE",
            endpoint="/audits/{audit_number}/observations/{scope}/{sequence}",
            http_status=200,
        )
        return {"sequence": sequence, "deleted": True}
    finally:
        db_connection.close()
