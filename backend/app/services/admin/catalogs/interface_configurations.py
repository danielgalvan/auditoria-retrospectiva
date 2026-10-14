"""Leitura e gravação de configurações globais da interface."""

from typing import Any

import oracledb

CONFIGURATION_CODE = "MOSTRAR_VALORES_AUDITORIA"
QUANTITY_INPUT_CONFIGURATION_CODE = "QUANTIDADE_GLOSA_INFORMADA"
DISCOUNTED_QUANTITY_MODE = "discounted"
RELEASED_QUANTITY_MODE = "released"
ROLE_ASSIGNMENT_MODE_CODE = "PAPEL_DEFINIDO_POR"
SHOW_PROFILE_SWITCHER_CODE = "MOSTRAR_TROCA_PERFIL"


def get_interface_configurations(connection: Any) -> dict[str, Any]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc("INTERFACE_CONFIGURACAO_PCK.OBTER", [output])
        result_cursor = output.getvalue()
        rows = result_cursor.fetchall()
        values = {
            str(code or "").strip().upper(): str(value or "").strip().upper()
            for code, value in rows
        }
        quantity_input = values.get(QUANTITY_INPUT_CONFIGURATION_CODE, "GLOSADA")
        quantity_mode = (
            RELEASED_QUANTITY_MODE
            if quantity_input == "LIBERADA"
            else DISCOUNTED_QUANTITY_MODE
        )
        role_assignment_mode = (
            "user"
            if values.get(ROLE_ASSIGNMENT_MODE_CODE, "PERFIL") == "USUARIO"
            else "profile"
        )
        return {
            "showAuditValues": values.get(CONFIGURATION_CODE, "S") == "S",
            "discountQuantityInput": quantity_mode,
            "roleAssignmentMode": role_assignment_mode,
            "showProfileSwitcher": values.get(SHOW_PROFILE_SWITCHER_CODE, "S") == "S",
        }
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def _save_configuration(
    connection: Any, code: str, value: str, username: str
) -> None:
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_CONFIGURACAO_PCK.SALVAR",
            [code, value, str(username or "").strip().upper()],
        )
        connection.commit()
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


def save_discount_quantity_input(
    connection: Any, mode: str, username: str
) -> dict[str, str]:
    stored_value = {
        DISCOUNTED_QUANTITY_MODE: "GLOSADA",
        RELEASED_QUANTITY_MODE: "LIBERADA",
    }.get(str(mode or "").strip().lower())
    if stored_value is None:
        raise ValueError("Escolha quantidade glosada ou quantidade liberada.")

    _save_configuration(
        connection, QUANTITY_INPUT_CONFIGURATION_CODE, stored_value, username
    )
    return {"discountQuantityInput": str(mode).strip().lower()}


def save_show_audit_values(
    connection: Any, enabled: bool, username: str
) -> dict[str, bool]:
    _save_configuration(
        connection,
        CONFIGURATION_CODE,
        "S" if enabled else "N",
        username,
    )
    return {"showAuditValues": enabled}


def save_role_assignment_mode(
    connection: Any, mode: str, username: str
) -> dict[str, str]:
    stored_value = {"profile": "PERFIL", "user": "USUARIO"}.get(
        str(mode or "").strip().lower()
    )
    if stored_value is None:
        raise ValueError("Escolha se o papel será definido por perfil ou usuário.")

    _save_configuration(connection, ROLE_ASSIGNMENT_MODE_CODE, stored_value, username)
    return {"roleAssignmentMode": str(mode).strip().lower()}


def save_show_profile_switcher(
    connection: Any, enabled: bool, username: str
) -> dict[str, bool]:
    _save_configuration(
        connection,
        SHOW_PROFILE_SWITCHER_CODE,
        "S" if enabled else "N",
        username,
    )
    return {"showProfileSwitcher": enabled}
