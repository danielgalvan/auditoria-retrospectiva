"""Dados da conta usados no formulário de relatório de intercâmbio."""

from datetime import datetime
from typing import Any
import oracledb


def format_datetime(value: datetime | None) -> str:
    return value.strftime("%Y-%m-%dT%H:%M") if value else ""


def format_date(value: datetime | None) -> str:
    return value.strftime("%Y-%m-%d") if value else ""


def get_interchange_report_account_data(
    connection: Any,
    nr_seq_analise: int,
    nr_seq_conta: int,
    nr_id_transacao: int | None,
) -> dict[str, Any] | None:
    cursor = connection.cursor()
    source = None
    procedures_source = None
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_INTERCAMBIO_CONTA",
            [nr_seq_analise, nr_seq_conta, result],
        )
        source = result.getvalue()
        row = source.fetchone()
        if row is None:
            return None

        (
            status,
            billing_start_at,
            billing_end_at,
            entry_at,
            discharge_at,
            guide_number,
            beneficiary_code,
            beneficiary_name,
            beneficiary_age,
        ) = row
        result = {
            "partialAccount": status == "A",
            "periodStart": format_datetime(billing_start_at),
            "periodEnd": format_datetime(billing_end_at),
            "patientName": str(beneficiary_name or "").strip(),
            "requirementNumber": str(guide_number or ""),
            "beneficiaryCode": str(beneficiary_code or ""),
            "patientAge": str(beneficiary_age or "").strip(),
            "admissionAt": format_datetime(entry_at),
            "dischargeAt": format_datetime(discharge_at),
        }
        if nr_id_transacao is None:
            result["procedures"] = []
            return result

        procedures_result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_INTERCAMBIO_PROCEDIMENTOS",
            [nr_seq_analise, nr_seq_conta, nr_id_transacao, procedures_result],
        )
        procedures_source = procedures_result.getvalue()
        result["procedures"] = [
            {
                "code": str(code or ""),
                "description": str(description or "").strip(),
                "performedAt": format_date(performed_at),
                "originCode": str(origin_code or ""),
                "origin": str(origin or "").strip(),
            }
            for code, description, performed_at, origin_code, origin in procedures_source.fetchall()
        ]
        return result
    finally:
        try:
            if procedures_source is not None:
                procedures_source.close()
        finally:
            try:
                if source is not None:
                    source.close()
            finally:
                cursor.close()
