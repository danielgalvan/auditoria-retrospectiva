"""Consulta de autorizações delegada ao Oracle."""

from typing import Any
import oracledb


def _date(value: Any) -> str | None:
    return value.isoformat() if value else None


def get_audit_authorizations(connection: Any, nr_seq_guia: int) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    result = cursor.var(oracledb.CURSOR)
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_AUTORIZACOES_PCK.OBTER", [nr_seq_guia, result]
        )
        source = result.getvalue()
        return [
            {
                "biometrics": row[0] or "",
                "guideNumber": str(row[1]),
                "requestNumber": str(row[2]) if row[2] is not None else "",
                "requestedAt": _date(row[3]),
                "authorizedAt": _date(row[4]),
                "injunctionNumber": str(row[5]) if row[5] is not None else "",
                "attachmentBatch": row[6] or "",
                "passwordExpiresAt": _date(row[7]),
            }
            for row in source.fetchall()
        ]
    finally:
        if result.getvalue() is not None:
            result.getvalue().close()
        cursor.close()


def get_account_guide_number(
    connection: Any, audit_number: int, account_number: int
) -> int | None:
    cursor = connection.cursor()
    output = cursor.var(int)
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_AUTORIZACOES_PCK.OBTER_GUIA_CONTA",
            [audit_number, account_number, output],
        )
        value = output.getvalue()
        if hasattr(value, "fetchone"):
            row = value.fetchone()
            value = row[0] if row else None
        return int(value) if value is not None else None
    finally:
        cursor.close()
