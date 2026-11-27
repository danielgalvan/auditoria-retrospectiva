"""Leitura e gravação de configurações globais da interface."""

from typing import Any

import oracledb

CONFIGURATION_CODE = "MOSTRAR_VALORES_AUDITORIA"
QUANTITY_INPUT_CONFIGURATION_CODE = "QUANTIDADE_GLOSA_INFORMADA"
DISCOUNTED_QUANTITY_MODE = "discounted"
RELEASED_QUANTITY_MODE = "released"
SHOW_PROFILE_SWITCHER_CODE = "MOSTRAR_TROCA_PERFIL"
DEFAULT_RELEASE_MOTIVE_CONFIGURATION_CODE = "MOTIVO_PADRAO_LIBERACAO_ITEM"
DEFAULT_GLOSA_MOTIVE_CONFIGURATION_CODE = "MOTIVO_PADRAO_GLOSA_ITEM"
DEFAULT_SECOND_CONSULTATION_GLOSA_MOTIVE_CONFIGURATION_CODE = (
    "MOTIVO_PADRAO_GLOSA_SEGUNDA_CONSULTA"
)
DEFAULT_SECOND_CONSULTATION_RELEASE_MOTIVE_CONFIGURATION_CODE = (
    "MOTIVO_PADRAO_LIBERACAO_SEGUNDA_CONSULTA"
)
HONORARIA_REVENUE_GROUP_CONFIGURATION_CODE = "GRUPO_RECEITA_HONORARIOS"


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
        quantity_input = values.get(QUANTITY_INPUT_CONFIGURATION_CODE, "LIBERADA")
        quantity_mode = (
            RELEASED_QUANTITY_MODE
            if quantity_input == "LIBERADA"
            else DISCOUNTED_QUANTITY_MODE
        )
        return {
            "showAuditValues": values.get(CONFIGURATION_CODE, "S") == "S",
            "discountQuantityInput": quantity_mode,
            "defaultReleaseMotiveId": values.get(
                DEFAULT_RELEASE_MOTIVE_CONFIGURATION_CODE, ""
            ),
            "defaultGlosaMotiveId": values.get(
                DEFAULT_GLOSA_MOTIVE_CONFIGURATION_CODE, ""
            ),
            "defaultSecondConsultationGlosaMotiveId": values.get(
                DEFAULT_SECOND_CONSULTATION_GLOSA_MOTIVE_CONFIGURATION_CODE, ""
            ),
            "defaultSecondConsultationReleaseMotiveId": values.get(
                DEFAULT_SECOND_CONSULTATION_RELEASE_MOTIVE_CONFIGURATION_CODE, ""
            ),
            "honorariaExpenseTypeId": values.get(
                HONORARIA_REVENUE_GROUP_CONFIGURATION_CODE, ""
            ),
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


def _save_default_motive(
    connection: Any, code: str, motive_id: int, username: str, label: str
) -> dict[str, str]:
    if int(motive_id) <= 0:
        raise ValueError(f"Selecione um motivo padrão de {label} válido.")

    _save_configuration(connection, code, str(int(motive_id)), username)
    return {f"default{label.title()}MotiveId": str(int(motive_id))}


def save_default_release_motive(
    connection: Any, motive_id: int, username: str
) -> dict[str, str]:
    return _save_default_motive(
        connection,
        DEFAULT_RELEASE_MOTIVE_CONFIGURATION_CODE,
        motive_id,
        username,
        "release",
    )


def save_default_glosa_motive(
    connection: Any, motive_id: int, username: str
) -> dict[str, str]:
    return _save_default_motive(
        connection,
        DEFAULT_GLOSA_MOTIVE_CONFIGURATION_CODE,
        motive_id,
        username,
        "glosa",
    )


def save_default_second_consultation_glosa_motive(
    connection: Any, motive_id: int, username: str
) -> dict[str, str]:
    if int(motive_id) <= 0:
        raise ValueError("Selecione um motivo padrão de glosa da Segunda Consulta válido.")

    _save_configuration(
        connection,
        DEFAULT_SECOND_CONSULTATION_GLOSA_MOTIVE_CONFIGURATION_CODE,
        str(int(motive_id)),
        username,
    )
    return {"defaultSecondConsultationGlosaMotiveId": str(int(motive_id))}


def save_default_second_consultation_release_motive(
    connection: Any, motive_id: int, username: str
) -> dict[str, str]:
    if int(motive_id) <= 0:
        raise ValueError(
            "Selecione um motivo padrão de liberação da Segunda Consulta válido."
        )

    _save_configuration(
        connection,
        DEFAULT_SECOND_CONSULTATION_RELEASE_MOTIVE_CONFIGURATION_CODE,
        str(int(motive_id)),
        username,
    )
    return {"defaultSecondConsultationReleaseMotiveId": str(int(motive_id))}


def get_honoraria_revenue_groups(connection: Any) -> list[dict[str, str]]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc("INTERFACE_CONFIGURACAO_PCK.OBTER_GRUPOS_RECEITA", [output])
        result_cursor = output.getvalue()
        return [
            {"id": str(sequence), "description": str(description or "").strip()}
            for sequence, description in result_cursor.fetchall()
        ]
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def save_honoraria_expense_type(
    connection: Any, revenue_group_id: int, username: str
) -> dict[str, str]:
    if int(revenue_group_id) <= 0:
        raise ValueError("Selecione um grupo de receita válido para Honorários.")

    _save_configuration(
        connection,
        HONORARIA_REVENUE_GROUP_CONFIGURATION_CODE,
        str(int(revenue_group_id)),
        username,
    )
    return {"honorariaExpenseTypeId": str(int(revenue_group_id))}
