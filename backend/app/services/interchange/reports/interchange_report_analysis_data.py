"""Dados da análise usados no formulário de relatório de intercâmbio."""

from datetime import datetime
from typing import Any

import oracledb


def format_datetime(value: datetime | None) -> str:
    return value.strftime("%Y-%m-%dT%H:%M") if value else ""


def format_date(value: datetime | None) -> str:
    return value.strftime("%Y-%m-%d") if value else ""


def get_interchange_report_analysis_data(
    connection: Any,
    nr_seq_analise: int,
    nr_id_transacao: int | None,
) -> dict[str, Any] | None:
    cursor = connection.cursor()
    source = None
    procedures_source = None
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_INTERCAMBIO_PCK.OBTER_INTERCAMBIO_ANALISE",
            [nr_seq_analise, result],
        )
        source = result.getvalue()
        row = source.fetchone()
        if row is None or not row[0]:
            return None

        (
            _,
            partial_account_flag,
            billing_start_at,
            billing_end_at,
            entry_at,
            discharge_at,
            guide_number,
            beneficiary_code,
            beneficiary_name,
            beneficiary_age,
        ) = row
        analysis_data = {
            "partialAccount": partial_account_flag == "S"
            if partial_account_flag is not None
            else None,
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
            analysis_data["procedures"] = []
            return analysis_data

        procedures_result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_INTERCAMBIO_PCK.OBTER_INTERCAMBIO_PROCEDIMENTOS",
            [nr_seq_analise, nr_id_transacao, procedures_result],
        )
        procedures_source = procedures_result.getvalue()
        analysis_data["procedures"] = [
            {
                "code": str(code or ""),
                "description": str(description or "").strip(),
                "performedAt": format_date(performed_at),
                "originCode": str(origin_code or ""),
                "origin": str(origin or "").strip(),
            }
            for code, description, performed_at, origin_code, origin in procedures_source.fetchall()
        ]
        return analysis_data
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
