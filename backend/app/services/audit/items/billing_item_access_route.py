"""Consulta e alteração da via de acesso de procedimentos de honorários."""

from typing import Any

import oracledb


def get_billing_item_access_routes(connection: Any) -> list[dict[str, str]]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc("INTERFACE_AUDITORIA_HONORARIOS_PCK.OBTER_VIAS_ACESSO", [output])
        result_cursor = output.getvalue()
        return [
            {"code": str(code).strip(), "description": str(description).strip()}
            for code, description in result_cursor.fetchall()
        ]
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def update_billing_item_access_route(
    connection: Any,
    *,
    audit_number: int,
    transaction_id: int,
    account_number: int,
    procedure_account_id: int,
    group_sequence: int,
    establishment: int,
    access_route_code: str,
    username: str,
) -> None:
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_HONORARIOS_PCK.ALTERAR_VIA_ACESSO",
            [
                audit_number,
                transaction_id,
                account_number,
                procedure_account_id,
                group_sequence,
                establishment,
                access_route_code,
                username,
            ],
        )
    except oracledb.DatabaseError as error:
        connection.rollback()
        _translate_access_route_error(error)
        raise
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def _translate_access_route_error(error: oracledb.DatabaseError) -> None:
    message = str(error)
    if "ORA-20981" in message:
        raise ValueError("A via de acesso selecionada não está disponível.") from error
    if "ORA-20982" in message:
        raise ValueError("O procedimento não pertence aos honorários desta análise.") from error
