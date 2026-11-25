from fastapi import APIRouter, Depends, HTTPException, Path, Query

from app.security.session import require_authenticated_connection
from app.services.auth.session.user_connection import managed_user_connection
from app.services.audit.workflow.audit_editability import get_audit_editability
from app.services.audit.occurrences.audit_occurrence_commands import (
    activate_audit_occurrences,
)
from app.services.audit.occurrences.audit_account_history import (
    get_audit_account_history,
)
from app.services.audit.occurrences.audit_occurrence_queries import (
    get_audit_account_opinions,
    get_advance_audit_billing_context,
    get_audit_item_history,
    get_audit_item_opinions,
    get_audit_occurrence_observation,
    get_audit_occurrences,
)
from app.routers.audit.items.audit_occurrence_route_helpers import (
    _validate_occurrence_item_context,
    _validate_opinion_item_context,
)


router = APIRouter()


@router.get("/{audit_number}/billing-items/history")
def get_billing_item_history(
    audit_number: int,
    connection: str = Query(...),
    nr_seq_conta_proc: int | None = Query(None, gt=0),
    nr_seq_conta_mat: int | None = Query(None, gt=0),
    nr_seq_proc_partic: int | None = Query(None, gt=0),
    session: dict = Depends(require_authenticated_connection),
):
    """Consulta o histórico Tasy ligado ao item, sem incluir o histórico da conta."""
    _validate_opinion_item_context(
        nr_seq_conta_proc, nr_seq_conta_mat, nr_seq_proc_partic
    )
    with managed_user_connection(connection, session) as db_connection:
        return {
            "history": get_audit_item_history(
                db_connection,
                audit_number,
                nr_seq_conta_proc,
                nr_seq_conta_mat,
                nr_seq_proc_partic,
            )
        }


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
    with managed_user_connection(connection, session) as db_connection:
        return {
            "opinions": get_audit_item_opinions(
                db_connection,
                audit_number,
                nr_seq_conta_proc,
                nr_seq_conta_mat,
                nr_seq_proc_partic,
            )
        }


@router.get("/{audit_number}/accounts/{nr_seq_conta}/opinions")
def get_billing_account_opinions(
    audit_number: int,
    nr_seq_conta: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Consulta os pareceres vinculados à conta, sem incluir os pareceres de itens."""
    with managed_user_connection(connection, session) as db_connection:
        return {
            "opinions": get_audit_account_opinions(
                db_connection,
                audit_number,
                nr_seq_conta,
            )
        }


@router.get("/{audit_number}/accounts/{nr_seq_conta}/history")
def get_billing_account_history(
    audit_number: int,
    nr_seq_conta: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Consulta eventos e observações já registrados, sem ativar ocorrências."""
    with managed_user_connection(connection, session) as db_connection:
        return {
            "history": get_audit_account_history(
                db_connection,
                audit_number,
                nr_seq_conta,
            )
        }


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
    with managed_user_connection(connection, session) as db_connection:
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
        advance_audit = None
        if nr_seq_conta_proc is not None or nr_seq_conta_mat is not None:
            advance_audit = get_advance_audit_billing_context(
                db_connection,
                audit_number,
                nr_seq_conta,
                nr_seq_conta_proc,
                nr_seq_conta_mat,
            )
        return {
            "occurrences": get_audit_occurrences(
                db_connection, audit_number, nr_seq_conta
            ),
            "advanceAudit": advance_audit,
        }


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
    with managed_user_connection(connection, session) as db_connection:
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
            raise HTTPException(
                status_code=404, detail="Glosa ou ocorrência não encontrada."
            )
        return details
