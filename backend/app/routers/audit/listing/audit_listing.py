from datetime import date
from fastapi import APIRouter, Depends, Query
from app.security.audit_area_access import require_audit_area_access
from app.security.session import require_authenticated_connection
from app.services.audit.listing.audit_list_data import get_audit_list_data
from app.services.auth.session.user_connection import managed_user_connection

router = APIRouter(
    prefix="/audits",
    tags=["Auditorias"],
    dependencies=[Depends(require_authenticated_connection)],
)


@router.get("/", dependencies=[Depends(require_audit_area_access)])
def get_audits(
    connection: str = Query(...),
    nr_seq_analise: int | None = Query(None),
    guide_type: str | None = Query(None),
    audit_status: str | None = Query(None),
    auditor_responsibility: str = Query(
        "all", pattern="^(all|mine|assigned|unassigned)$"
    ),
    responsible_group: int | None = Query(None),
    batch_number: int | None = Query(None),
    batch_protocol: int | None = Query(None),
    provider_name: str | None = Query(None),
    original_value_from: float | None = Query(None),
    original_value_to: float | None = Query(None),
    date_filter: str | None = Query(None),
    date_from: date | None = Query(None),
    date_to: date | None = Query(None),
    beneficiary_code: str | None = Query(None),
    beneficiary_name: str | None = Query(None),
    operator_guide: str | None = Query(None),
    release_audit_alert: bool = Query(False),
    analysis_origin: str | None = Query(None),
    session: dict = Depends(require_authenticated_connection),
):
    with managed_user_connection(connection, session) as db:
        result = get_audit_list_data(
            db,
            nr_seq_analise,
            guide_type,
            audit_status,
            auditor_responsibility,
            session.get("username"),
            responsible_group,
            batch_number,
            batch_protocol,
            provider_name,
            original_value_from=original_value_from,
            original_value_to=original_value_to,
            date_filter=date_filter,
            date_from=date_from,
            date_to=date_to,
            beneficiary_code=beneficiary_code,
            beneficiary_name=beneficiary_name,
            operator_guide=operator_guide,
            release_audit_alert=release_audit_alert,
            analysis_origin=analysis_origin,
        )
        return result
