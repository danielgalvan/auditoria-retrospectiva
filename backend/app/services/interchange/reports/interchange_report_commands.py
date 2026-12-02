"""Gravação e exclusão do relatório de intercâmbio pela package Oracle."""

import json
from typing import Any

import oracledb

from app.services.interchange.reports.interchange_report_query import (
    get_interchange_report_interface,
)


def save_interchange_report_interface(
    connection: Any,
    nr_seq_analise: int,
    data: dict[str, Any],
    nm_usuario: str,
    profile_role: str | None = None,
) -> dict[str, Any]:
    cursor = connection.cursor()
    try:
        report_id = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_INTERCAMBIO_PCK.SALVAR_RELATORIO",
            [
                nr_seq_analise,
                json.dumps(data, default=str),
                nm_usuario,
                profile_role,
                report_id,
            ],
        )
        connection.commit()
        return get_interchange_report_interface(connection, nr_seq_analise) or {}
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def delete_interchange_report_interface(connection: Any, nr_seq_analise: int) -> bool:
    cursor = connection.cursor()
    try:
        deleted = cursor.var(str, size=1)
        cursor.callproc(
            "INTERFACE_INTERCAMBIO_PCK.EXCLUIR_RELATORIO",
            [nr_seq_analise, deleted],
        )
        connection.commit()
        return deleted.getvalue() == "S"
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()
