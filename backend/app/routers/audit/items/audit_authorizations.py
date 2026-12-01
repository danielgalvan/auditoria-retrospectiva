from fastapi import APIRouter, Depends, HTTPException, Query

from app.errors.http import internal_http_error
from app.schemas.audit.advance_audit_decision import (
    AdvanceAuditItemDecisionPayload,
    AdvanceAuditItemReversalPayload,
)
from app.security.audit_permissions import ensure_audit_route_editable
from app.security.auditor_roles import require_audit_edit_access
from app.security.session import require_authenticated_connection
from app.services.audit.context.audit_authorizations_data import (
    get_advance_audit_guides,
    get_audit_authorizations,
)
from app.services.audit.context.advance_audit_decisions import (
    save_advance_audit_item_decision,
    undo_advance_audit_item_decision,
)
from app.services.audit.context.beneficiary_data import get_beneficiary_data
from app.services.audit.items.billing_item_transactions import (
    get_saved_billing_transaction,
)
from app.services.observability.audit_event_logging import record_audit_event
from app.services.auth.session.user_connection import managed_user_connection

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
    with managed_user_connection(connection, session) as db_connection:
        return get_audit_authorizations(db_connection, audit_number)


@router.get("/{audit_number}/advance-guides")
def get_advance_authorization_guides(
    audit_number: int,
    connection: str = Query(...),
    nr_id_transacao: int = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Consulta guias de autorização antecipada vinculadas ao beneficiário da análise."""
    with managed_user_connection(connection, session) as db_connection:
        return get_advance_audit_guides(db_connection, audit_number, nr_id_transacao)


@router.post(
    "/{audit_number}/advance-guides/items/decision",
    dependencies=[Depends(require_audit_edit_access)],
)
def save_advance_authorization_item_decision(
    audit_number: int,
    payload: AdvanceAuditItemDecisionPayload,
    connection: str = Query(...),
    transaction_id: int = Query(..., ge=1),
    session: dict = Depends(require_authenticated_connection),
):
    """Registra decisão, quantidades, justificativa e glosas na interface."""
    _validate_advance_transaction(session, audit_number, transaction_id)
    with managed_user_connection(connection, session) as db_connection:
        try:
            ensure_audit_route_editable(db_connection, audit_number, session)
            beneficiary = get_beneficiary_data(db_connection, audit_number, transaction_id)
            if beneficiary is None or not beneficiary.get("codBeneficiario"):
                raise HTTPException(
                    status_code=404,
                    detail="Não foi possível identificar o beneficiário desta análise.",
                )
            save_advance_audit_item_decision(
                db_connection,
                analysis_number=audit_number,
                beneficiary_id=int(beneficiary["codBeneficiario"]),
                guide_sequence=payload.guide_sequence,
                item_sequence=payload.item_sequence,
                item_type=payload.item_type,
                authorized_quantity=payload.authorized_quantity,
                notes=payload.notes,
                glosa_sequences=payload.glosa_sequences,
                username=session["username"],
            )
            db_connection.commit()
            record_audit_event(
                connection,
                session,
                category="CHANGE",
                action="advance_audit_item_decision_saved",
                outcome="SUCCEEDED",
                source="BACKEND",
                resource_type="ADVANCE_AUDIT_ITEM",
                resource_id=payload.item_sequence,
                http_method="POST",
                endpoint="/audits/{audit_number}/advance-guides/items/decision",
                http_status=200,
                details={
                    "audit_number": audit_number,
                    "guide_sequence": payload.guide_sequence,
                    "item_type": payload.item_type,
                    "authorized_quantity": str(payload.authorized_quantity),
                },
            )
            return {"success": True}
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
        except HTTPException:
            raise
        except Exception as error:
            db_connection.rollback()
            raise internal_http_error(
                error,
                detail="Não foi possível registrar a decisão do item da guia. Atualize a análise e tente novamente.",
                context="Falha ao registrar a decisão do item da guia.",
            ) from error


@router.post(
    "/{audit_number}/advance-guides/items/undo-decision",
    dependencies=[Depends(require_audit_edit_access)],
)
def undo_advance_authorization_item_decision(
    audit_number: int,
    payload: AdvanceAuditItemReversalPayload,
    connection: str = Query(...),
    transaction_id: int = Query(..., ge=1),
    session: dict = Depends(require_authenticated_connection),
):
    """Desfaz a decisão e as glosas do item na análise atual da interface."""
    _validate_advance_transaction(session, audit_number, transaction_id)
    with managed_user_connection(connection, session) as db_connection:
        try:
            ensure_audit_route_editable(db_connection, audit_number, session)
            beneficiary = get_beneficiary_data(db_connection, audit_number, transaction_id)
            if beneficiary is None or not beneficiary.get("codBeneficiario"):
                raise HTTPException(
                    status_code=404,
                    detail="Não foi possível identificar o beneficiário desta análise.",
                )
            undo_advance_audit_item_decision(
                db_connection,
                analysis_number=audit_number,
                beneficiary_id=int(beneficiary["codBeneficiario"]),
                guide_sequence=payload.guide_sequence,
                item_sequence=payload.item_sequence,
                item_type=payload.item_type,
                username=session["username"],
            )
            db_connection.commit()
            record_audit_event(
                connection,
                session,
                category="CHANGE",
                action="advance_audit_item_decision_undone",
                outcome="SUCCEEDED",
                source="BACKEND",
                resource_type="ADVANCE_AUDIT_ITEM",
                resource_id=payload.item_sequence,
                http_method="POST",
                endpoint="/audits/{audit_number}/advance-guides/items/undo-decision",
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
            raise internal_http_error(
                error,
                detail="Não foi possível desfazer a decisão do item da guia. Atualize a análise e tente novamente.",
                context="Falha ao desfazer a decisão do item da guia.",
            ) from error


def _validate_advance_transaction(
    session: dict, audit_number: int, transaction_id: int
):
    saved_transaction_id = get_saved_billing_transaction(session, audit_number)
    if saved_transaction_id is None or saved_transaction_id != transaction_id:
        raise HTTPException(
            status_code=409,
            detail="A transação da análise não está ativa nesta sessão.",
        )
