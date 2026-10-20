"""Consulta de autorizações delegada ao Oracle."""

from typing import Any
import oracledb

from app.services.common.oracle_values import iso_date_or_none


def get_audit_authorizations(
    connection: Any, nr_seq_analise: int
) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    result = cursor.var(oracledb.CURSOR)
    result_cursor = None
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_AUTORIZACOES_PCK.OBTER_ANALISE",
            [nr_seq_analise, result],
        )
        result_cursor = result.getvalue()
        return [
            {
                "biometrics": row[0] or "",
                "guideNumber": str(row[1]),
                "requestNumber": str(row[2]) if row[2] is not None else "",
                "requestedAt": iso_date_or_none(row[3]),
                "authorizedAt": iso_date_or_none(row[4]),
                "injunctionNumber": str(row[5]) if row[5] is not None else "",
                "attachmentBatch": row[6] or "",
                "passwordExpiresAt": iso_date_or_none(row[7]),
            }
            for row in result_cursor.fetchall()
        ]
    finally:
        try:
            if result_cursor is not None:
                result_cursor.close()
        finally:
            cursor.close()


def get_account_guide_number(
    connection: Any, audit_number: int, account_number: int
) -> int | None:
    """Resolve a guia principal de uma conta dentro da análise informada."""
    cursor = connection.cursor()
    output = cursor.var(int)
    result_cursor = None
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_AUTORIZACOES_PCK.OBTER_GUIA_CONTA",
            [audit_number, account_number, output],
        )
        value = output.getvalue()
        if hasattr(value, "fetchone"):
            result_cursor = value
            row = result_cursor.fetchone()
            value = row[0] if row else None
        return int(value) if value is not None else None
    finally:
        try:
            if result_cursor is not None:
                result_cursor.close()
        finally:
            cursor.close()
