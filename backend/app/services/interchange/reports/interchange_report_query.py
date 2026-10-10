"""Leitura do relatório de intercâmbio persistido pela package Oracle."""

from contextlib import ExitStack
from typing import Any

import oracledb

from app.services.interchange.reports.interchange_report_mapping import (
    format_date,
    format_datetime,
    map_details,
)


def get_interchange_report_interface(
    connection: Any, nr_seq_analise: int, nr_seq_conta: int
) -> dict[str, Any] | None:
    cursor = connection.cursor()
    with ExitStack() as cleanup:
        cleanup.callback(cursor.close)
        header_ref = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_INTERCAMBIO_PCK.OBTER_CABECALHO",
            [nr_seq_analise, nr_seq_conta, header_ref],
        )
        header_cursor = header_ref.getvalue()
        if header_cursor is not None:
            cleanup.callback(header_cursor.close)
        row = header_cursor.fetchone()
        if row is None:
            return None
        (
            report_id,
            partial,
            start,
            end,
            patient,
            requirement,
            beneficiary,
            admission,
            discharge,
            age,
            detail_id,
        ) = row
        procedures_ref = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_INTERCAMBIO_PCK.OBTER_PROCEDIMENTOS", [report_id, procedures_ref]
        )
        procedures_cursor = procedures_ref.getvalue()
        if procedures_cursor is not None:
            cleanup.callback(procedures_cursor.close)
        procedures = [
            {
                "id": str(item[0]),
                "originCode": str(item[1] or ""),
                "code": str(item[2] or ""),
                "description": str(item[3] or "").strip(),
                "performedAt": format_date(item[4]),
            }
            for item in procedures_cursor.fetchall()
        ]
        details = {}
        if detail_id:
            details_ref = cursor.var(oracledb.CURSOR)
            cursor.callproc(
                "INTERFACE_INTERCAMBIO_PCK.OBTER_DETALHES", [detail_id, details_ref]
            )
            details_cursor = details_ref.getvalue()
            if details_cursor is not None:
                cleanup.callback(details_cursor.close)
            details = map_details(details_cursor.fetchone())
        return {
            "reportId": str(report_id),
            "partialAccount": partial == "S",
            "periodStart": format_datetime(start),
            "periodEnd": format_datetime(end),
            "patientName": str(patient or "").strip(),
            "requirementNumber": str(requirement or ""),
            "beneficiaryCode": str(beneficiary or ""),
            "admissionAt": format_datetime(admission),
            "dischargeAt": format_datetime(discharge),
            "patientAge": str(age or "").strip(),
            "procedures": procedures,
            "details": details,
        }
