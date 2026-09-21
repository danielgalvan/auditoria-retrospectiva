from fastapi import APIRouter, Depends, HTTPException, Query

from app.schemas.audits import (
    AuditOccurrenceGlossPayload,
    AuditOccurrenceReleasePayload,
    AuditOccurrenceStatusPayload,
)
from app.security.session import require_authenticated_connection
from app.security.audit_permissions import ensure_audit_route_editable
from app.services.audit_authorizations_data import (
    get_account_guide_number,
    get_audit_authorizations,
)
from app.services.audit_editability import get_audit_editability
from app.services.audit_discount_reasons_data import get_audit_discount_reasons
from app.services.audit_occurrences_data import (
    activate_audit_occurrences,
    get_audit_occurrences,
    gloss_audit_occurrence,
    release_audit_occurrence,
    update_audit_occurrence_status,
)
from app.services.audit_protocol_data import (
    get_account_protocol_number,
    get_audit_protocol,
)
from app.services.user_connection import get_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


@router.get("/discount-reasons")
def get_discount_reasons(
    connection: str = Query(...),
    ie_tipo_motivo: str = Query("N", pattern="^[NS]$"),
    session: dict = Depends(require_authenticated_connection),
):
    """Lista motivos de glosa e seus pareceres padrão para os diálogos de glosa."""
    db_connection = get_user_connection(connection, session)
    try:
        return get_audit_discount_reasons(
            db_connection,
            int(session.get("establishment") or 1),
            motive_type=ie_tipo_motivo,
        )
    finally:
        db_connection.close()


@router.get("/{audit_number}/authorizations")
def get_authorizations(
    audit_number: int,
    nr_seq_guia: int | None = Query(None),
    nr_seq_conta: int | None = Query(None),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Consulta autorizações usando a guia materializada nos itens."""
    db_connection = get_user_connection(connection, session)
    try:
        guide_number = nr_seq_guia or (
            get_account_guide_number(db_connection, audit_number, nr_seq_conta)
            if nr_seq_conta is not None
            else None
        )
        if guide_number is None:
            raise HTTPException(
                status_code=404, detail="Guia não encontrada para a conta selecionada"
            )
        return get_audit_authorizations(db_connection, guide_number)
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
    """Materializa ocorrências da conta ou do item, preservando sua hierarquia Tasy."""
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


@router.patch("/{audit_number}/occurrences/{occurrence_id}")
def update_occurrence_status(
    audit_number: int,
    occurrence_id: int,
    payload: AuditOccurrenceStatusPayload,
    nr_seq_conta: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Ativa ou inativa uma ocorrência materializada para a conta selecionada."""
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
        return {
            "occurrences": get_audit_occurrences(
                db_connection, audit_number, nr_seq_conta
            )
        }
    finally:
        db_connection.close()


@router.post("/{audit_number}/occurrences/{occurrence_id}/gloss")
def gloss_occurrence(
    audit_number: int,
    occurrence_id: int,
    payload: AuditOccurrenceGlossPayload,
    nr_seq_conta: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Aplica motivo e parecer à ocorrência e executa a glosa Tasy do item."""
    if payload.nr_seq_conta_mat and (
        payload.nr_seq_conta_proc or payload.nr_seq_proc_partic
    ):
        raise HTTPException(
            status_code=422,
            detail="Material não pode ser combinado com procedimento ou participante.",
        )
    if payload.nr_seq_proc_partic and not payload.nr_seq_conta_proc:
        raise HTTPException(
            status_code=422,
            detail="Participante exige o procedimento pai da conta.",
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
        return {
            "occurrences": get_audit_occurrences(
                db_connection, audit_number, nr_seq_conta
            )
        }
    finally:
        db_connection.close()


@router.post("/{audit_number}/occurrences/{occurrence_id}/release")
def release_occurrence(
    audit_number: int,
    occurrence_id: int,
    payload: AuditOccurrenceReleasePayload,
    nr_seq_conta: int = Query(...),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Libera o item pelo fluxo Tasy e atualiza as ocorrências da conta."""
    if payload.nr_seq_conta_mat and (
        payload.nr_seq_conta_proc or payload.nr_seq_proc_partic
    ):
        raise HTTPException(
            status_code=422,
            detail="Material não pode ser combinado com procedimento ou participante.",
        )
    if payload.nr_seq_proc_partic and not payload.nr_seq_conta_proc:
        raise HTTPException(
            status_code=422,
            detail="Participante exige o procedimento pai da conta.",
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
        return {
            "transactionId": transaction,
            "occurrences": get_audit_occurrences(
                db_connection, audit_number, nr_seq_conta
            ),
        }
    finally:
        db_connection.close()


@router.get("/{audit_number}/protocol")
def get_protocol(
    audit_number: int,
    nr_seq_protocolo: int | None = Query(None),
    nr_seq_conta: int | None = Query(None),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Consulta o protocolo associado à conta selecionada."""
    db_connection = get_user_connection(connection, session)
    try:
        protocol_number = nr_seq_protocolo or (
            get_account_protocol_number(db_connection, audit_number, nr_seq_conta)
            if nr_seq_conta is not None
            else None
        )
        if protocol_number is None:
            raise HTTPException(
                status_code=404,
                detail="Protocolo não encontrado para a conta selecionada",
            )
        protocol = get_audit_protocol(db_connection, protocol_number)
        if protocol is None:
            raise HTTPException(status_code=404, detail="Protocolo não encontrado")
        return protocol
    finally:
        db_connection.close()
