from fastapi import APIRouter, Depends, HTTPException, Query

from app.schemas.audit.advance_audit_decision import (
    AdvanceAuditItemGlosaPayload,
    AdvanceAuditOccurrenceStatusPayload,
    AdvanceAuditItemReversalPayload,
)
from app.security.audit_permissions import ensure_audit_route_editable
from app.security.auditor_roles import require_audit_edit_access
from app.security.session import require_authenticated_connection
from app.services.audit.context.audit_authorizations_data import (
    get_advance_audit_guides,
    get_audit_authorizations,
)
from app.services.audit.context.advance_audit_occurrences import (
    update_advance_audit_occurrence_status,
)
from app.services.audit.context.advance_audit_decisions import (
    gloss_advance_audit_item,
    undo_advance_audit_item_glosa,
)
from app.services.audit.context.beneficiary_data import get_beneficiary_data
from app.services.audit.items.billing_item_transactions import get_saved_billing_transaction
from app.services.audit.workflow.audit_editability import (
    get_audit_editability,
    get_start_analysis_decision,
)
from app.services.observability.audit_event_logging import record_audit_event
from app.services.auth.session.user_connection import get_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


@router.get("/{audit_number}/authorizations")
def get_authorizations(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Consulta todas as autorizações vinculadas à análise."""
    db_connection = get_user_connection(connection, session)
    try:
        return get_audit_authorizations(db_connection, audit_number)
    finally:
        db_connection.close()


@router.get("/{audit_number}/advance-guides")
def get_advance_authorization_guides(
    audit_number: int,
    connection: str = Query(...),
    nr_id_transacao: int = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Consulta guias de autorização antecipada vinculadas ao beneficiário da análise."""
    db_connection = get_user_connection(connection, session)
    try:
        return get_advance_audit_guides(db_connection, audit_number, nr_id_transacao)
    finally:
        db_connection.close()


@router.post(
    "/{audit_number}/advance-guides/items/gloss",
    dependencies=[Depends(require_audit_edit_access)],
)
def gloss_advance_authorization_item(
    audit_number: int,
    payload: AdvanceAuditItemGlosaPayload,
    connection: str = Query(...),
    transaction_id: int = Query(..., ge=1),
    session: dict = Depends(require_authenticated_connection),
):
    """Glosa um item da guia antecipada do beneficiário da análise."""
    _validate_advance_transaction(session, audit_number, transaction_id)
    db_connection = get_user_connection(connection, session)
    try:
        ensure_audit_route_editable(db_connection, audit_number, session)
        beneficiary = get_beneficiary_data(db_connection, audit_number, transaction_id)
        if beneficiary is None or not beneficiary.get("codBeneficiario"):
            raise HTTPException(
                status_code=404,
                detail="Não foi possível identificar o beneficiário desta análise.",
            )
        gloss_advance_audit_item(
            db_connection,
            beneficiary_id=int(beneficiary["codBeneficiario"]),
            guide_sequence=payload.guide_sequence,
            item_sequence=payload.item_sequence,
            item_type=payload.item_type,
            motive_id=payload.motive_id,
            notes=payload.notes,
            establishment=int(session.get("establishment") or 1),
            username=session["username"],
        )
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="advance_audit_item_glossed",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="ADVANCE_AUDIT_ITEM",
            resource_id=payload.item_sequence,
            http_method="POST",
            endpoint="/audits/{audit_number}/advance-guides/items/gloss",
            http_status=200,
            details={
                "audit_number": audit_number,
                "guide_sequence": payload.guide_sequence,
                "item_type": payload.item_type,
                "motive_id": payload.motive_id,
            },
        )
        return {"success": True}
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    except HTTPException:
        raise
    except Exception as error:
        db_connection.rollback()
        raise HTTPException(
            status_code=502,
            detail=f"Não foi possível glosar o item da guia: {error}",
        ) from error
    finally:
        db_connection.close()


@router.post(
    "/{audit_number}/advance-guides/items/undo-gloss",
    dependencies=[Depends(require_audit_edit_access)],
)
def undo_advance_authorization_item_glosa(
    audit_number: int,
    payload: AdvanceAuditItemReversalPayload,
    connection: str = Query(...),
    transaction_id: int = Query(..., ge=1),
    session: dict = Depends(require_authenticated_connection),
):
    """Reverte a glosa e a decisão do item pela rotina nativa do Tasy."""
    _validate_advance_transaction(session, audit_number, transaction_id)
    db_connection = get_user_connection(connection, session)
    try:
        ensure_audit_route_editable(db_connection, audit_number, session)
        beneficiary = get_beneficiary_data(db_connection, audit_number, transaction_id)
        if beneficiary is None or not beneficiary.get("codBeneficiario"):
            raise HTTPException(
                status_code=404,
                detail="Não foi possível identificar o beneficiário desta análise.",
            )
        undo_advance_audit_item_glosa(
            db_connection,
            beneficiary_id=int(beneficiary["codBeneficiario"]),
            guide_sequence=payload.guide_sequence,
            item_sequence=payload.item_sequence,
            item_type=payload.item_type,
            username=session["username"],
        )
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="advance_audit_item_glosa_undone",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="ADVANCE_AUDIT_ITEM",
            resource_id=payload.item_sequence,
            http_method="POST",
            endpoint="/audits/{audit_number}/advance-guides/items/undo-gloss",
            http_status=200,
            details={
                "audit_number": audit_number,
                "guide_sequence": payload.guide_sequence,
                "item_type": payload.item_type,
            },
        )
        return {"success": True}
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    except HTTPException:
        raise
    except Exception as error:
        db_connection.rollback()
        raise HTTPException(
            status_code=502,
            detail=f"Não foi possível desfazer a glosa do item da guia: {error}",
        ) from error
    finally:
        db_connection.close()


@router.post(
    "/{audit_number}/advance-guides/items/occurrence-status",
    dependencies=[Depends(require_audit_edit_access)],
)
def update_advance_authorization_occurrence_status(
    audit_number: int,
    payload: AdvanceAuditOccurrenceStatusPayload,
    connection: str = Query(...),
    transaction_id: int = Query(..., ge=1),
    session: dict = Depends(require_authenticated_connection),
):
    """Ativa ou inativa a ocorrência do item na auditoria Tasy existente da guia."""
    _validate_advance_transaction(session, audit_number, transaction_id)
    db_connection = get_user_connection(connection, session)
    try:
        ensure_audit_route_editable(db_connection, audit_number, session)
        beneficiary = get_beneficiary_data(db_connection, audit_number, transaction_id)
        if beneficiary is None or not beneficiary.get("codBeneficiario"):
            raise HTTPException(
                status_code=404,
                detail="Não foi possível identificar o beneficiário desta análise.",
            )
        editability = get_audit_editability(
            db_connection,
            audit_number,
            session["username"],
            get_start_analysis_decision(session, audit_number),
        )
        group_sequence = editability.get("responsibleGroup") or editability.get(
            "auditGroupSequence"
        )
        if not group_sequence:
            raise HTTPException(
                status_code=403,
                detail="Não foi possível identificar o grupo responsável pela análise.",
            )

        update_advance_audit_occurrence_status(
            db_connection,
            beneficiary_id=int(beneficiary["codBeneficiario"]),
            guide_sequence=payload.guide_sequence,
            item_sequence=payload.item_sequence,
            item_type=payload.item_type,
            occurrence_sequence=payload.occurrence_sequence,
            occurrence_type=payload.occurrence_type,
            active=payload.active,
            group_sequence=int(group_sequence),
            username=session["username"],
        )
        db_connection.commit()
        record_audit_event(
            connection,
            session,
            category="CHANGE",
            action="advance_audit_occurrence_status_changed",
            outcome="SUCCEEDED",
            source="BACKEND",
            resource_type="ADVANCE_AUDIT_OCCURRENCE",
            resource_id=payload.occurrence_sequence,
            http_method="POST",
            endpoint="/audits/{audit_number}/advance-guides/items/occurrence-status",
            http_status=200,
            details={
                "audit_number": audit_number,
                "guide_sequence": payload.guide_sequence,
                "item_sequence": payload.item_sequence,
                "item_type": payload.item_type,
                "occurrence_type": payload.occurrence_type,
                "active": payload.active,
            },
        )
        return {"success": True}
    except ValueError as error:
        db_connection.rollback()
        raise HTTPException(status_code=422, detail=str(error)) from error
    except HTTPException:
        raise
    except Exception as error:
        db_connection.rollback()
        raise HTTPException(
            status_code=502,
            detail=f"Não foi possível alterar a situação da ocorrência da guia: {error}",
        ) from error
    finally:
        db_connection.close()


def _validate_advance_transaction(session: dict, audit_number: int, transaction_id: int):
    saved_transaction_id = get_saved_billing_transaction(session, audit_number)
    if saved_transaction_id is None or saved_transaction_id != transaction_id:
        raise HTTPException(
            status_code=409,
            detail="A transação da análise não está ativa nesta sessão.",
        )
