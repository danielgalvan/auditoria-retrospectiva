from fastapi import APIRouter, Depends, HTTPException, Path, Query

from app.schemas.audit.audits import (
    AuditOccurrenceGlossPayload,
    AuditOccurrenceReleasePayload,
    AuditOccurrenceStatusPayload,
)
from app.security.audit_permissions import ensure_audit_route_editable
from app.security.session import require_authenticated_connection
from app.security.auditor_roles import require_audit_edit_access
from app.services.audit.workflow.audit_editability import get_audit_editability
from app.services.audit.occurrences.audit_occurrences_data import (
    activate_audit_occurrences,
    get_audit_account_opinions,
    get_audit_item_opinions,
    get_audit_occurrence_observation,
    get_audit_occurrences,
    gloss_audit_occurrence,
    release_audit_occurrence,
    update_audit_occurrence_status,
)
from app.services.auth.session.user_connection import get_user_connection
from app.services.observability.audit_event_logging import record_audit_event

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


def _validate_occurrence_item_context(
    nr_seq_conta_proc: int | None,
    nr_seq_conta_mat: int | None,
    nr_seq_proc_partic: int | None,
):
    if nr_seq_conta_mat and (nr_seq_conta_proc or nr_seq_proc_partic):
        raise HTTPException(
            status_code=422,
            detail="Material não pode ser combinado com procedimento ou participante.",
        )
    if nr_seq_proc_partic and not nr_seq_conta_proc:
        raise HTTPException(
            status_code=422,
            detail="Participante exige o procedimento pai da conta.",
        )


def _validate_opinion_item_context(
    nr_seq_conta_proc: int | None,
    nr_seq_conta_mat: int | None,
    nr_seq_proc_partic: int | None,
):
    if (
        sum(
            value is not None
            for value in (nr_seq_conta_proc, nr_seq_conta_mat, nr_seq_proc_partic)
        )
        != 1
    ):
        raise HTTPException(
            status_code=422,
            detail="Informe exatamente um identificador de procedimento, material ou participante.",
        )


@router.get("/{audit_number}/billing-items/opinions")
def get_billing_item_opinions(
    audit_number: int,
    connection: str = Query(...),
    nr_seq_conta_proc: int | None = Query(None, gt=0),
    nr_seq_conta_mat: int | None = Query(None, gt=0),
    nr_seq_proc_partic: int | None = Query(None, gt=0),
    session: dict = Depends(require_authenticated_connection),
):
    """Consulta apenas os pareceres ligados ao identificador do item informado."""
    _validate_opinion_item_context(
        nr_seq_conta_proc, nr_seq_conta_mat, nr_seq_proc_partic
    )
    db_connection = get_user_connection(connection, session)
    try:
        return {
            "opinions": get_audit_item_opinions(
                db_connection,
                audit_number,
                nr_seq_conta_proc,
                nr_seq_conta_mat,
                nr_seq_proc_partic,
            )
        }
    finally:
        db_connection.close()


@router.get("/{audit_number}/accounts/{nr_seq_conta}/opinions")
def get_billing_account_opinions(
    audit_number: int,
    nr_seq_conta: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Consulta os pareceres vinculados à conta, sem incluir os pareceres de itens."""
    db_connection = get_user_connection(connection, session)
    try:
        return {
            "opinions": get_audit_account_opinions(
                db_connection,
                audit_number,
                nr_seq_conta,
            )
        }
    finally:
        db_connection.close()


@router.get("/{audit_number}/occurrences")
def get_occurrences(
    audit_number: int,
    nr_seq_conta: int = Query(...),
    nr_seq_conta_proc: int | None = Query(None, gt=0),
    nr_seq_conta_mat: int | None = Query(None, gt=0),
    nr_seq_proc_partic: int | None = Query(None, gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Materializa ocorrências da conta ou item, preservando a hierarquia Tasy."""
    _validate_occurrence_item_context(
        nr_seq_conta_proc, nr_seq_conta_mat, nr_seq_proc_partic
    )
    db_connection = get_user_connection(connection, session)
    try:
        editability = get_audit_editability(
            db_connection, audit_number, session.get("username")
        )
        activate_audit_occurrences(
            db_connection,
            audit_number,
            nr_seq_conta,
            editability.get("responsibleGroup"),
            session["username"],
            nr_seq_conta_proc,
            nr_seq_conta_mat,
            nr_seq_proc_partic,
        )
        return {
            "occurrences": get_audit_occurrences(
                db_connection, audit_number, nr_seq_conta
            )
        }
    finally:
        db_connection.close()


@router.get("/{audit_number}/occurrences/{occurrence_id}/observation")
def get_occurrence_observation(
    audit_number: int,
    occurrence_id: int = Path(..., gt=0),
    nr_seq_conta: int = Query(..., ge=1),
    nr_seq_conta_proc: int | None = Query(None, gt=0),
    nr_seq_conta_mat: int | None = Query(None, gt=0),
    nr_seq_proc_partic: int | None = Query(None, gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Retorna a observação e a documentação do cliente da glosa/ocorrência selecionada."""
    _validate_occurrence_item_context(
        nr_seq_conta_proc, nr_seq_conta_mat, nr_seq_proc_partic
    )
    db_connection = get_user_connection(connection, session)
    try:
        editability = get_audit_editability(
            db_connection, audit_number, session.get("username")
        )
        activate_audit_occurrences(
            db_connection,
            audit_number,
            nr_seq_conta,
            editability.get("responsibleGroup"),
            session["username"],
            nr_seq_conta_proc,
            nr_seq_conta_mat,
            nr_seq_proc_partic,
        )
        details = get_audit_occurrence_observation(
            db_connection, audit_number, nr_seq_conta, occurrence_id
        )
        if details is None:
            raise HTTPException(status_code=404, detail="Glosa ou ocorrência não encontrada.")
        return details
    finally:
        db_connection.close()


@router.patch(
    "/{audit_number}/occurrences/{occurrence_id}",
    dependencies=[Depends(require_audit_edit_access)],
)
def update_occurrence_status(
    audit_number: int,
    occurrence_id: int,
    payload: AuditOccurrenceStatusPayload,
    nr_seq_conta: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Ativa ou inativa ocorrência materializada para a conta selecionada."""
    db_connection = get_user_connection(connection, session)
    try:
        ensure_audit_route_editable(db_connection, audit_number, session)
        update_audit_occurrence_status(
            db_connection,
            occurrence_id,
            payload.active,
            session["username"],
            audit_number,
        )
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="occurrence_status_changed",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="OCCURRENCE",
            resource_id=occurrence_id,
            http_method="PATCH",
            endpoint="/audits/{audit_number}/occurrences/{occurrence_id}",
            http_status=200,
            details={"new_code": "ACTIVE" if payload.active else "INACTIVE"},
        )
        return {
            "occurrences": get_audit_occurrences(
                db_connection, audit_number, nr_seq_conta
            )
        }
    finally:
        db_connection.close()


@router.post(
    "/{audit_number}/occurrences/{occurrence_id}/gloss",
    dependencies=[Depends(require_audit_edit_access)],
)
def gloss_occurrence(
    audit_number: int,
    occurrence_id: int,
    payload: AuditOccurrenceGlossPayload,
    nr_seq_conta: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Aplica parecer à ocorrência e executa o fluxo de glosa Tasy do item."""
    _validate_occurrence_item_context(
        payload.nr_seq_conta_proc,
        payload.nr_seq_conta_mat,
        payload.nr_seq_proc_partic,
    )
    db_connection = get_user_connection(connection, session)
    try:
        ensure_audit_route_editable(db_connection, audit_number, session)
        editability = get_audit_editability(
            db_connection, audit_number, session.get("username")
        )
        gloss_audit_occurrence(
            db_connection,
            audit_number,
            nr_seq_conta,
            editability.get("responsibleGroup"),
            occurrence_id,
            payload.nr_seq_mot_liberacao,
            payload.ds_parecer.strip(),
            payload.nr_seq_conta_proc,
            payload.nr_seq_conta_mat,
            payload.nr_seq_proc_partic,
            int(session.get("establishment", 1)),
            session["username"],
        )
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="item_glossed",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="OCCURRENCE",
            resource_id=occurrence_id,
            http_method="POST",
            endpoint="/audits/{audit_number}/occurrences/{occurrence_id}/gloss",
            http_status=200,
            details={"reason_code": payload.nr_seq_mot_liberacao},
        )
        return {
            "occurrences": get_audit_occurrences(
                db_connection, audit_number, nr_seq_conta
            )
        }
    finally:
        db_connection.close()


@router.post(
    "/{audit_number}/occurrences/{occurrence_id}/release",
    dependencies=[Depends(require_audit_edit_access)],
)
def release_occurrence(
    audit_number: int,
    occurrence_id: int,
    payload: AuditOccurrenceReleasePayload,
    nr_seq_conta: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Libera o item pelo fluxo Tasy e atualiza ocorrências da conta."""
    _validate_occurrence_item_context(
        payload.nr_seq_conta_proc,
        payload.nr_seq_conta_mat,
        payload.nr_seq_proc_partic,
    )
    db_connection = get_user_connection(connection, session)
    try:
        ensure_audit_route_editable(db_connection, audit_number, session)
        editability = get_audit_editability(
            db_connection, audit_number, session.get("username")
        )
        transaction = release_audit_occurrence(
            db_connection,
            audit_number,
            nr_seq_conta,
            editability.get("responsibleGroup"),
            occurrence_id,
            payload.nr_seq_mot_liberacao,
            payload.ds_parecer.strip(),
            payload.nr_id_transacao,
            payload.nr_seq_conta_proc,
            payload.nr_seq_conta_mat,
            payload.nr_seq_proc_partic,
            int(session.get("establishment", 1)),
            session["username"],
        )
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="item_released",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="OCCURRENCE",
            resource_id=occurrence_id,
            http_method="POST",
            endpoint="/audits/{audit_number}/occurrences/{occurrence_id}/release",
            http_status=200,
            details={"reason_code": payload.nr_seq_mot_liberacao},
        )
        return {
            "transactionId": transaction,
            "occurrences": get_audit_occurrences(
                db_connection, audit_number, nr_seq_conta
            ),
        }
    finally:
        db_connection.close()
