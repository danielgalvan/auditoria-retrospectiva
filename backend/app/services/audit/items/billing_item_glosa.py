"""Comandos de decisão do item delegados ao package Oracle da interface."""

from typing import Any

import oracledb


_ORACLE_MESSAGES = {
    "ORA-20020": "O contexto do item é inválido.",
    "ORA-20021": "O item não pertence à análise carregada. Atualize a conta e tente novamente.",
    "ORA-20022": "O item não possui quantidade apresentada.",
    "ORA-20023": "A quantidade liberada deve estar entre zero e a quantidade apresentada.",
    "ORA-20025": "Este motivo TISS já está ativo para o item.",
    "ORA-20026": "Configure o motivo padrão da decisão pendente nas configurações da interface.",
    "ORA-20027": "O motivo TISS não está habilitado para uso.",
}


def _call_item_command(connection: Any, procedure: str, parameters: list[Any]) -> None:
    cursor = connection.cursor()
    try:
        cursor.callproc(f"INTERFACE_AUDITORIA_GLOSAS_PCK.{procedure}", parameters)
        connection.commit()
    except oracledb.DatabaseError as error:
        connection.rollback()
        message = str(error)
        for oracle_code, user_message in _ORACLE_MESSAGES.items():
            if oracle_code in message:
                raise ValueError(user_message) from error
        raise ValueError(
            "O Tasy não concluiu a decisão do item. Confira os motivos configurados e tente novamente."
        ) from error
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def add_tiss_glosa_to_billing_item(
    connection: Any,
    *,
    audit_number: int,
    transaction_id: int,
    account_number: int,
    procedure_account_id: int | None,
    material_account_id: int | None,
    procedure_participant_id: int | None,
    tiss_motive_id: int,
    group_sequence: int | None,
    username: str,
) -> None:
    _call_item_command(
        connection,
        "ADICIONAR_GLOSA_TISS_ITEM",
        [
            audit_number,
            transaction_id,
            account_number,
            procedure_account_id,
            material_account_id,
            procedure_participant_id,
            tiss_motive_id,
            group_sequence,
            username,
        ],
    )


def gloss_billing_item(
    connection: Any,
    *,
    audit_number: int,
    transaction_id: int,
    account_number: int,
    procedure_account_id: int | None,
    material_account_id: int | None,
    procedure_participant_id: int | None,
    motive_id: int,
    discounted_quantity: float,
    notes: str,
    establishment: int,
    group_sequence: int | None,
    username: str,
) -> None:
    _call_item_command(
        connection,
        "GLOSAR_ITEM",
        [
            audit_number,
            transaction_id,
            account_number,
            procedure_account_id,
            material_account_id,
            procedure_participant_id,
            motive_id,
            discounted_quantity,
            notes,
            establishment,
            group_sequence,
            username,
        ],
    )


def release_billing_item(
    connection: Any,
    *,
    audit_number: int,
    transaction_id: int,
    account_number: int,
    procedure_account_id: int | None,
    material_account_id: int | None,
    procedure_participant_id: int | None,
    motive_id: int,
    released_quantity: float,
    notes: str,
    establishment: int,
    group_sequence: int | None,
    username: str,
) -> None:
    _call_item_command(
        connection,
        "LIBERAR_ITEM",
        [
            audit_number,
            transaction_id,
            account_number,
            procedure_account_id,
            material_account_id,
            procedure_participant_id,
            motive_id,
            released_quantity,
            notes,
            establishment,
            group_sequence,
            username,
        ],
    )
