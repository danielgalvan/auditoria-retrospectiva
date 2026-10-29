"""Alteração de status das ocorrências antecipadas delegada ao Oracle."""

from typing import Any

import oracledb


def update_advance_audit_occurrence_status(
    connection: Any,
    *,
    beneficiary_id: int,
    guide_sequence: int,
    item_sequence: int,
    item_type: str,
    occurrence_sequence: int,
    occurrence_type: str,
    active: bool,
    group_sequence: int,
    username: str,
) -> None:
    """Altera a ocorrência da auditoria ativa e confere o status aplicado pelo Tasy."""
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_AUTORIZACOES_PCK.ATUALIZAR_STATUS_OCORRENCIA",
            [
                beneficiary_id,
                guide_sequence,
                item_sequence,
                item_type,
                occurrence_sequence,
                occurrence_type,
                "S" if active else "N",
                group_sequence,
                username,
            ],
        )
    except oracledb.DatabaseError as error:
        connection.rollback()
        _translate_occurrence_error(error)
        raise
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def _translate_occurrence_error(error: oracledb.DatabaseError) -> None:
    messages = {
        "ORA-20971": "Item ou tipo de ocorrência inválido.",
        "ORA-20972": "Não foi encontrada uma ocorrência analisável em uma auditoria ativa desta guia.",
        "ORA-20973": "O Tasy não aplicou a alteração para o grupo responsável por esta ocorrência.",
    }
    for code, message in messages.items():
        if code in str(error):
            raise ValueError(message) from error
