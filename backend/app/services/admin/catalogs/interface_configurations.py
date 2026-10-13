"""Leitura e gravação de configurações globais da interface."""

from typing import Any

import oracledb

CONFIGURATION_CODE = "MOSTRAR_VALORES_AUDITORIA"


def get_interface_configurations(connection: Any) -> dict[str, bool]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc("INTERFACE_CONFIGURACAO_PCK.OBTER", [output])
        result_cursor = output.getvalue()
        row = result_cursor.fetchone()
        if row is None:
            return {"showAuditValues": True}
        return {"showAuditValues": str(row[1] or "S").strip().upper() == "S"}
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def save_show_audit_values(
    connection: Any, enabled: bool, username: str
) -> dict[str, bool]:
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_CONFIGURACAO_PCK.SALVAR",
            [
                CONFIGURATION_CODE,
                "S" if enabled else "N",
                str(username or "").strip().upper(),
            ],
        )
        connection.commit()
        return {"showAuditValues": enabled}
    except oracledb.DatabaseError as error:
        connection.rollback()
        message = str(error)
        if "ORA-20201" in message:
            raise ValueError("Configuração não permitida.") from error
        if "ORA-20202" in message:
            raise ValueError("Valor inválido para a configuração.") from error
        if "ORA-20203" in message:
            raise ValueError("Usuário de atualização inválido.") from error
        raise
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()
