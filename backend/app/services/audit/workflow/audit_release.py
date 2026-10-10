"""Desvinculação do auditor responsável."""

from typing import Any


def release_audit(
    connection: Any,
    audit_group_sequence: int,
    username: str,
    audit_number: int,
    establishment: int,
) -> None:
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_ACOES_PCK.DESVINCULAR",
            [audit_group_sequence, username, audit_number, establishment],
        )
        connection.commit()
    except Exception:
        # Evita deixar a conexão em transação abortada para a próxima operação.
        connection.rollback()
        raise
    finally:
        cursor.close()
