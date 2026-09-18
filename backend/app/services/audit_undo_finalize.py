from typing import Any


def undo_finalize_audit(
    connection: Any,
    audit_number: int,
    group_sequence: int,
    group_number: int,
    username: str,
    establishment: int,
) -> None:
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_ACOES_PCK.DESFAZER_FINALIZACAO",
            [group_sequence, group_number, username, audit_number, establishment],
        )
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()
