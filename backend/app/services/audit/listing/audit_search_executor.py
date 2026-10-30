"""Execução da procedure Tasy responsável pela pesquisa de auditorias."""

from typing import Any

import oracledb

from app.services.audit.listing.audit_search_parameters import build_search_parameters
from app.services.audit.listing.audit_search_result_mapper import (
    map_interface_rows,
)
from app.services.common.oracle_values import scalar_out


def execute_audit_search(
    connection: Any,
    filters: dict[str, Any],
    username: str,
    establishment: int,
    profile_code: int | None,
    previous_transaction_id: int | None = None,
) -> tuple[int, list[dict[str, Any]], str, int]:
    """Executa a wrapper Tasy e lê o cursor devolvido por ela."""
    cursor = connection.cursor()
    try:
        transaction_id = cursor.var(oracledb.NUMBER)
        transaction_id.setvalue(0, previous_transaction_id)
        result_cursor = cursor.var(oracledb.CURSOR)
        search_parameters = build_search_parameters(
            {**filters, "audit_username": username}, profile_code
        )
        cursor.callproc(
            "INTERFACE_OBTER_TB_BUSCA_LISTAGEM",
            [search_parameters, username, establishment, transaction_id, result_cursor],
        )
        generated_transaction_id = int(scalar_out(transaction_id.getvalue()))
        oracle_result_cursor = result_cursor.getvalue()
        try:
            rows = oracle_result_cursor.fetchall()
            total_count = int(rows[0][26] or 0) if rows and len(rows[0]) > 26 else len(rows)
            return (
                generated_transaction_id,
                map_interface_rows(rows, generated_transaction_id),
                search_parameters,
                total_count,
            )
        finally:
            oracle_result_cursor.close()
    finally:
        cursor.close()
