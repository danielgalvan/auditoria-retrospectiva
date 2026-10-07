from typing import Any

import oracledb


class ItemChecklistIncompleteError(Exception):
    """A Oracle rejeitou a finalização porque a conferência dos itens está incompleta."""


def finalize_audit(
    connection: Any,
    audit_number: int,
    group_number: int,
    username: str,
    establishment: int,
    transaction_id: int,
) -> str:
    cursor = connection.cursor()
    try:
        message = cursor.var(str, size=4000)
        cursor.callproc(
            "INTERFACE_AUDITORIA_ACOES_PCK.FINALIZAR",
            [audit_number, group_number, username, establishment, transaction_id, message],
        )
        connection.commit()
        return str(message.getvalue() or "")
    except oracledb.DatabaseError as error:
        connection.rollback()
        oracle_error = error.args[0] if error.args else None
        if getattr(oracle_error, "code", None) in {20041, 20043, 20044}:
            raise ItemChecklistIncompleteError(
                "Confira todos os itens da análise antes de finalizar."
            ) from error
        raise
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()
