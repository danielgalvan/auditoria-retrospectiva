"""Compatibilidade temporária para contratos antes expostos por ``models.audit``.

Os endpoints de auditoria estão organizados em ``app.routers`` por domínio.
Novas rotas não devem ser adicionadas a este módulo.
"""

from app.schemas.audits import AuditedCidPayload
from app.schemas.audit_messages import SentAuditMessagePayload
from app.schemas.interchange_reports import (
    InterchangeReportDetailsPayload,
    InterchangeReportHeaderPayload,
    InterchangeReportProcedurePayload,
)

__all__ = [
    "AuditedCidPayload",
    "SentAuditMessagePayload",
    "InterchangeReportDetailsPayload",
    "InterchangeReportHeaderPayload",
    "InterchangeReportProcedurePayload",
]
