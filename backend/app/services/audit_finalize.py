from typing import Any

import oracledb


def finalize_audit(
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
            "INTERFACE_AUDITORIA_ACOES_PCK.FINALIZAR",
            [audit_number, group_number, username, establishment, message],
        )
        connection.commit()
        return str(message.getvalue() or "")
    except oracledb.DatabaseError:
        connection.rollback()
        raise
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()
