"""Finaliza um grupo em lote, pela operação gerencial dedicada do Oracle."""

from typing import Any


def finalize_group_as_manager(
    connection: Any,
    audit_number: int,
    group_number: int,
    username: str,
    establishment: int,
) -> str:
    cursor = connection.cursor()
    try:
        message = cursor.var(str, size=4000)
        cursor.callproc(
            "INTERFACE_AUDITORIA_ACOES_PCK.FINALIZAR_GESTOR",
            [audit_number, group_number, username, establishment, message],
        )
        connection.commit()
        return str(message.getvalue() or "")
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()
