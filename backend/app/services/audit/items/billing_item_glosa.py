"""Comandos de decisão do item delegados ao package Oracle da interface."""

from logging import getLogger
from typing import Any

import oracledb


_ORACLE_MESSAGES = {
    "ORA-00060": (
        "O Tasy detectou conflito entre decisões simultâneas. "
        "Tente novamente após atualizar os itens."
    ),
    "ORA-20011": "O Tasy não encontrou um motivo TISS válido para este item.",
    "ORA-20020": "O contexto do item é inválido.",
    "ORA-20021": "O item não pertence à análise carregada. Atualize a conta e tente novamente.",
    "ORA-20022": "O item não possui quantidade apresentada.",
    "ORA-20023": "A quantidade liberada deve estar entre zero e a quantidade apresentada.",
    "ORA-20025": "Este motivo TISS já está ativo para o item.",
    "ORA-20026": "Configure o motivo padrão da decisão pendente nas configurações da interface.",
    "ORA-20027": "O motivo TISS não está habilitado para uso.",
    "ORA-20029": "O procedimento está glosado integralmente; não é possível decidir seus participantes.",
    "ORA-20030": "A glosa do participante é integral.",
    "ORA-20031": "A operação solicitada para o lote é inválida.",
    "ORA-20032": "Não foi possível identificar o participante para desfazer a glosa.",
    "ORA-20033": "O item não possui quantidade pendente para glosar.",
    "ORA-20034": "O item não possui quantidade pendente para liberar.",
}
_LOGGER = getLogger(__name__)


def _call_item_command(connection: Any, procedure: str, parameters: list[Any]) -> None:
    cursor = connection.cursor()
    try:
        cursor.callproc(f"INTERFACE_AUDITORIA_GLOSAS_PCK.{procedure}", parameters)
        connection.commit()
    except oracledb.DatabaseError as error:
        connection.rollback()
        message = str(error)
        _LOGGER.exception("Falha Oracle ao executar %s: %s", procedure, message)
        for oracle_code, user_message in _ORACLE_MESSAGES.items():
            if oracle_code in message:
                raise ValueError(user_message) from error
        raise ValueError(
            "O Tasy não concluiu a decisão do item. Confira os motivos configurados "
            "e tente novamente."
        ) from error
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def execute_billing_item_batch_decision(
    connection: Any,
    *,
    operation: str,
    audit_number: int,
    transaction_id: int,
    account_number: int,
    procedure_account_id: int | None,
    material_account_id: int | None,
    procedure_participant_id: int | None,
    work_item_id: int | None,
    motive_id: int,
    billed_quantity: float,
    discounted_quantity: float | None,
    released_quantity: float | None,
    notes: str,
    tiss_motive_id: int | None,
    establishment: int,
    group_sequence: int | None,
    username: str,
) -> int:
    """Aplica no Oracle uma decisão do lote e confirma o item atomicamente."""
    cursor = connection.cursor()
    transaction_id_out = cursor.var(oracledb.NUMBER)
    transaction_id_out.setvalue(0, transaction_id)
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_GLOSAS_PCK.EXECUTAR_DECISAO_LOTE_ITEM",
            [
                operation,
                audit_number,
                transaction_id_out,
                account_number,
                procedure_account_id,
                material_account_id,
                procedure_participant_id,
                work_item_id,
                motive_id,
                billed_quantity,
                discounted_quantity,
                released_quantity,
                notes,
                tiss_motive_id,
                establishment,
                group_sequence,
                username,
            ],
        )
        connection.commit()
        return int(transaction_id_out.getvalue() or transaction_id)
    except oracledb.DatabaseError as error:
        connection.rollback()
        message = str(error)
        _LOGGER.exception("Falha Oracle ao executar a decisão do lote")
        for oracle_code, user_message in _ORACLE_MESSAGES.items():
            if oracle_code in message:
                raise ValueError(user_message) from error
        raise ValueError(
            "O Tasy não concluiu a decisão do item. Confira os motivos configurados "
            "e tente novamente."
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
    establishment: int,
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
            establishment,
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


def revert_honoraria_participant_glosa(
    connection: Any,
    *,
    audit_number: int,
    transaction_id: int,
    account_number: int,
    procedure_account_id: int,
    procedure_participant_id: int,
    work_item_id: int,
    motive_id: int,
    notes: str,
    establishment: int,
    group_sequence: int | None,
    username: str,
) -> int:
    """Reverte a glosa do participante pelo fluxo nativo de liberação do Tasy."""
    cursor = connection.cursor()
    transaction_id_out = cursor.var(oracledb.NUMBER)
    transaction_id_out.setvalue(0, transaction_id)
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_GLOSAS_PCK.REVERTER_GLOSA_PARTICIPANTE",
            [
                audit_number,
                transaction_id_out,
                account_number,
                procedure_account_id,
                procedure_participant_id,
                work_item_id,
                motive_id,
                notes,
                establishment,
                group_sequence,
                username,
            ],
        )
        connection.commit()
        return int(transaction_id_out.getvalue() or transaction_id)
    except oracledb.DatabaseError as error:
        connection.rollback()
        message = str(error)
        for oracle_code, user_message in _ORACLE_MESSAGES.items():
            if oracle_code in message:
                raise ValueError(user_message) from error
        raise ValueError(
            "O Tasy não concluiu a reversão da glosa do participante. "
            "Confira o motivo de liberação e tente novamente."
        ) from error
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()
