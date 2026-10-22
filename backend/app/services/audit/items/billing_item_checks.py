"""Persistência da conferência de itens delegada à package Oracle."""

from typing import Any

import oracledb


class BillingItemChecklistError(Exception):
    """Falha de validação Oracle ao consultar ou alterar a conferência dos itens."""

    def __init__(self, message: str, status_code: int = 409):
        super().__init__(message)
        self.status_code = status_code


def _translate_oracle_check_error(error: oracledb.DatabaseError) -> None:
    oracle_error = error.args[0] if error.args else None
    messages = {
        20041: "A transação de itens não foi encontrada para esta análise.",
        20042: "O item informado não pertence à transação atual da análise.",
        20044: "Há itens sem identificador de origem e a conferência não pode ser validada.",
    }
    message = messages.get(getattr(oracle_error, "code", None))
    if message:
        raise BillingItemChecklistError(message) from error


def get_billing_item_checks(
    connection: Any, audit_number: int, transaction_id: int
) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_ITEM_CHECK_PCK.OBTER_STATUS",
            [audit_number, transaction_id, output],
        )
        result_cursor = output.getvalue()
        return [
            {
                "itemType": str(row[0]),
                "sourceId": str(row[1]),
                "checked": str(row[2]) == "S",
                "explicit": row[2] is not None,
            }
            for row in result_cursor.fetchall()
        ]
    except oracledb.DatabaseError as error:
        _translate_oracle_check_error(error)
        raise
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def set_billing_item_check(
    connection: Any,
    audit_number: int,
    transaction_id: int,
    item_type: str,
    source_id: int,
    checked: bool,
    username: str,
) -> None:
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_ITEM_CHECK_PCK.MARCAR_ITEM",
            [
                audit_number,
                transaction_id,
                item_type,
                source_id,
                "S" if checked else "N",
                username,
            ],
        )
        connection.commit()
    except oracledb.DatabaseError as error:
        connection.rollback()
        _translate_oracle_check_error(error)
        raise
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def set_all_billing_item_checks(
    connection: Any,
    audit_number: int,
    transaction_id: int,
    checked: bool,
    username: str,
) -> None:
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_ITEM_CHECK_PCK.MARCAR_TODOS",
            [audit_number, transaction_id, "S" if checked else "N", username],
        )
        connection.commit()
    except oracledb.DatabaseError as error:
        connection.rollback()
        _translate_oracle_check_error(error)
        raise
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()
