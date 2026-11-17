"""Consulta da listagem de auditorias técnicas."""

from datetime import date
from typing import Any
import json
import oracledb

from app.services.audit.listing.audit_list_formatting import (
    format_audit_currency,
    format_audit_date,
)


def map_beneficiary_type_code(value: Any) -> str | None:
    code = str(value or "").strip()
    if code == "3":
        return "interchange"
    if code in {"1", "2", "4", "5", "6", "7", "8"}:
        return "local"
    return None


def get_audit_list_data(
    connection: Any,
    nr_seq_analise: int | None = None,
    guide_type: str | None = None,
    audit_status: str | None = None,
    auditor_responsibility: str = "all",
    current_username: str | None = None,
    responsible_group: int | None = None,
    batch_number: int | None = None,
    batch_protocol: int | None = None,
    provider_name: str | None = None,
    original_value_from: float | None = None,
    original_value_to: float | None = None,
    date_filter: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    beneficiary_code: str | None = None,
    beneficiary_name: str | None = None,
    operator_guide: str | None = None,
    release_audit_alert: bool = False,
    analysis_origin: str | None = None,
) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        filtros = {
            "nr_seq_analise": nr_seq_analise,
            "guide_type": guide_type,
            "audit_status": audit_status,
            "auditor_responsibility": auditor_responsibility,
            "current_username": current_username,
            "responsible_group": responsible_group,
            "batch_number": batch_number,
            "batch_protocol": batch_protocol,
            "provider_name": provider_name,
            "original_value_from": original_value_from,
            "original_value_to": original_value_to,
            "date_filter": date_filter,
            "date_from": date_from.isoformat() if date_from else None,
            "date_to": date_to.isoformat() if date_to else None,
            "beneficiary_code": beneficiary_code,
            "beneficiary_name": beneficiary_name,
            "operator_guide": operator_guide,
            "release_audit_alert": 1 if release_audit_alert else 0,
            "analysis_origin": analysis_origin,
        }
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_LISTAGEM_PCK.OBTER",
            [json.dumps(filtros, default=str), result],
        )
        result_cursor = result.getvalue()
        return [
            {
                "nrSeqAnalise": row[0],
                "nrIdTransacao": row[1],
                "responsible": str(row[2] or "").strip() or "—",
                "batch": str(row[3] or "—"),
                "protocol": str(row[4] or "—"),
                "operatorGuide": str(row[5] or "—"),
                "type": str(row[6] or "—"),
                "accountType": str(row[7] or "—"),
                "analysisOrigin": str(row[8] or "—"),
                "group": str(row[10] or row[9] or "—"),
                "provider": str(row[11] or "").strip() or "—",
                "beneficiary": str(row[12] or "").strip() or "—",
                "cardNumber": str(row[13] or "—"),
                # Mantido como alias durante a transição dos consumidores da API.
                "codBeneficiario": str(row[13] or "—"),
                "receivedDate": format_audit_date(row[14]),
                "startDate": format_audit_date(row[15]),
                "endDate": format_audit_date(row[16]),
                "presentedValue": format_audit_currency(row[17]),
                "calculatedValue": format_audit_currency(row[18]),
                "discountedValue": format_audit_currency(row[19]),
                "releasedValue": format_audit_currency(row[20]),
                "status": row[21] or "—",
                "analysisDeadline": format_audit_date(row[22]),
                "beneficiaryType": map_beneficiary_type_code(row[23]) if len(row) > 23 else None,
                **(
                    {"attendanceDate": format_audit_date(row[24])}
                    if len(row) > 24
                    else {}
                ),
            }
            for row in result_cursor.fetchall()
        ]
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()
