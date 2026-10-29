"""Grava ou desfaz decisões de itens de guia pelas packages Oracle."""

from decimal import Decimal
from typing import Any

import oracledb


def save_advance_audit_item_decision(
    connection: Any,
    *,
    beneficiary_id: int,
    guide_sequence: int,
    item_sequence: int,
    item_type: str,
    authorized_quantity: Decimal,
    notes: str,
    username: str,
) -> None:
    """Registra a decisão e a quantidade autorizada pelo fluxo Tasy."""
    _call_decision_package(
        connection,
        "SALVAR_DECISAO_ITEM",
        [
            beneficiary_id,
            guide_sequence,
            item_sequence,
            item_type,
            authorized_quantity,
            notes,
            username,
        ],
    )


def undo_advance_audit_item_decision(
    connection: Any,
    *,
    beneficiary_id: int,
    guide_sequence: int,
    item_sequence: int,
    item_type: str,
    username: str,
) -> None:
    """Reverte a decisão do item pela rotina nativa do Tasy."""
    _call_decision_package(
        connection,
        "DESFAZER_DECISAO_ITEM",
        [beneficiary_id, guide_sequence, item_sequence, item_type, username],
    )


def _call_decision_package(
    connection: Any, procedure: str, parameters: list[Any]
) -> None:
    cursor = connection.cursor()
    try:
        cursor.callproc(
            f"INTERFACE_AUDITORIA_AUTORIZACOES_PCK.{procedure}", parameters
        )
    except oracledb.DatabaseError as error:
        connection.rollback()
        _translate_decision_error(error)
        raise
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def _translate_decision_error(error: oracledb.DatabaseError) -> None:
    messages = {
        "ORA-20961": "Tipo de item inválido.",
        "ORA-20962": "A guia já foi autorizada e não aceita alteração das decisões dos itens.",
        "ORA-20963": "O item não possui uma decisão para desfazer.",
        "ORA-20964": "O item não pertence a uma guia deste beneficiário.",
        "ORA-20965": "Informe a justificativa da decisão.",
        "ORA-20966": "O item não possui quantidade solicitada válida.",
        "ORA-20967": "A quantidade autorizada não pode exceder a quantidade solicitada.",
    }
    for code, message in messages.items():
        if code in str(error):
            raise ValueError(message) from error
