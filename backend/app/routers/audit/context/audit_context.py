from fastapi import APIRouter, Depends, HTTPException, Query

from app.security.auditor_roles import has_management_role
from app.security.session import require_authenticated_connection
from app.services.audit.context.audit_access_data import get_audit_access_data
from app.services.audit.context.audit_group_details import get_audit_group_details
from app.services.audit.context.audit_technical_data import get_audit_technical_data
from app.services.audit.context.audit_analysis_timing import get_audit_analysis_timing
from app.services.auth.session.user_connection import get_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


@router.get("/{audit_number}/technical-data")
def get_audit_technical_details(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Carrega o contexto técnico da auditoria para a transação pesquisada."""
    db_connection = get_user_connection(connection, session)
    try:
        transaction_id = session.get("audit_search_transaction_id")
        if transaction_id is None:
            raise HTTPException(
                status_code=409,
                detail="Execute uma pesquisa antes de abrir os detalhes da auditoria.",
            )
        data = get_audit_technical_data(db_connection, audit_number, transaction_id)
        if data is None:
            raise HTTPException(
                status_code=404, detail="Dados técnicos não encontrados para a análise"
            )
        return data
    finally:
        db_connection.close()


@router.get("/{audit_number}/analysis-timing")
def get_analysis_timing(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Carrega os tempos da análise para o cabeçalho e o rodapé da tela."""
    db_connection = get_user_connection(connection, session)
    try:
        data = get_audit_analysis_timing(db_connection, audit_number)
        if data is None:
            raise HTTPException(
                status_code=404, detail="Tempos da análise não encontrados"
            )
        return data
    finally:
        db_connection.close()


@router.get("/{audit_number}/group-details")
def get_analysis_group_details(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Carrega o histórico dos grupos somente para o papel Gestão."""
    if not has_management_role(session):
        raise HTTPException(
            status_code=403,
            detail="Apenas usuários com papel Gestão podem consultar os detalhes dos grupos.",
        )

    db_connection = get_user_connection(connection, session)
    try:
        return get_audit_group_details(db_connection, audit_number)
    finally:
        db_connection.close()


@router.get("/{audit_number}/access-data")
def get_analysis_access_data(
    audit_number: int,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    """Consulta o log e o resumo dos tempos de acesso de uma análise."""
    if not has_management_role(session):
        raise HTTPException(
            status_code=403,
            detail="Apenas usuários com papel Gestão podem consultar os dados de acesso.",
        )

    db_connection = get_user_connection(connection, session)
    try:
        return get_audit_access_data(db_connection, audit_number)
    finally:
        db_connection.close()
