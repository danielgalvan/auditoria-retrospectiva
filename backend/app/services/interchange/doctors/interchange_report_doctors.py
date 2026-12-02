"""Médicos habilitados e vínculo enfermeiro-médico do relatório de intercâmbio."""

from typing import Any

import oracledb


def get_interchange_report_doctors(connection: Any) -> list[dict[str, str]]:
    cursor = connection.cursor()
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_MEDICO_INTERCAMBIO_PCK.OBTER_MEDICOS_HABILITADOS",
            [result],
        )
        source = result.getvalue()
        return [
            {
                "code": str(code),
                "name": str(name).strip(),
                "status": str(status).strip(),
            }
            for name, code, status in source.fetchall()
            if name is not None and code is not None
        ]
    finally:
        if "source" in locals():
            source.close()
        cursor.close()


def get_interchange_report_doctors_for_user(
    connection: Any, username: str, role: str | None
) -> list[dict[str, Any]]:
    """Obtém os médicos permitidos ao papel atual conforme a regra Oracle."""
    cursor = connection.cursor()
    source = None
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_MEDICO_INTERCAMBIO_PCK.OBTER_MEDICOS_RELATORIO",
            [role, username, result],
        )
        source = result.getvalue()
        return [
            {
                "code": str(code),
                "name": str(name).strip(),
                "status": str(status).strip(),
                "isCurrentUser": is_current_user == "S",
            }
            for name, code, status, is_current_user in source.fetchall()
            if name is not None and code is not None
        ]
    finally:
        if source is not None:
            source.close()
        cursor.close()


def get_interchange_nurse_physician(
    connection: Any, username: str
) -> dict[str, str] | None:
    cursor = connection.cursor()
    source = None
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_MEDICO_INTERCAMBIO_PCK.OBTER_MEDICO_PAR_USUARIO",
            [username, result],
        )
        source = result.getvalue()
        row = source.fetchone()
        if row is None:
            return None
        code, name = row
        if code is None or name is None:
            return None
        return {"code": str(code), "name": str(name).strip()}
    finally:
        if source is not None:
            source.close()
        cursor.close()
