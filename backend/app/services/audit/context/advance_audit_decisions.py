"""Grava ou desfaz decisões antecipadas nas tabelas da interface Oracle."""

import json
from decimal import Decimal
from typing import Any

import oracledb


def save_advance_audit_item_decision(
    connection: Any,
    *,
    analysis_number: int,
    beneficiary_id: int,
    guide_sequence: int,
    item_sequence: int,
    item_type: str,
    authorized_quantity: Decimal,
    notes: str,
    glosa_sequences: list[int],
    username: str,
) -> None:
    """Registra quantidades, justificativa e glosas vinculadas à análise atual."""
    cursor = connection.cursor()
    try:
        glosas_json = cursor.var(oracledb.DB_TYPE_CLOB)
        glosas_json.setvalue(0, json.dumps(glosa_sequences, separators=(",", ":")))
        cursor.callproc(
            "INTERFACE_AUDITORIA_AUTORIZACOES_PCK.SALVAR_DECISAO_ITEM",
            [
                analysis_number,
                beneficiary_id,
                guide_sequence,
                item_sequence,
                item_type,
                authorized_quantity,
                notes,
                glosas_json,
                username,
            ],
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


def undo_advance_audit_item_decision(
    connection: Any,
    *,
    analysis_number: int,
    beneficiary_id: int,
    guide_sequence: int,
    item_sequence: int,
    item_type: str,
    username: str,
) -> None:
    """Remove a decisão e suas glosas da análise atual da interface."""
    _call_decision_package(
        connection,
        "DESFAZER_DECISAO_ITEM",
        [analysis_number, beneficiary_id, guide_sequence, item_sequence, item_type, username],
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
        "ORA-20962": "A guia não está mais disponível para a auditoria antecipada.",
        "ORA-20963": "O item não possui uma decisão para desfazer.",
        "ORA-20964": "O item não pertence a uma guia deste beneficiário.",
        "ORA-20965": "Informe a justificativa da decisão.",
        "ORA-20966": "O item não possui quantidade solicitada válida.",
        "ORA-20967": "A quantidade autorizada não pode exceder a quantidade solicitada.",
        "ORA-20968": "Uma ou mais glosas TISS não estão habilitadas para uso.",
        "ORA-20969": "A decisão desta guia já foi finalizada e está somente para consulta.",
    }
    for code, message in messages.items():
        if code in str(error):
            raise ValueError(message) from error
