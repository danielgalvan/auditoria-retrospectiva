"""Grava uma cópia editável da decisão antecipada na análise de cobrança."""

import json
from decimal import Decimal
from typing import Any

import oracledb


def save_billing_advance_audit_decision(
    connection: Any,
    *,
    analysis_number: int,
    account_number: int,
    procedure_account_id: int | None,
    material_account_id: int | None,
    source_analysis_number: int,
    guide_sequence: int,
    guide_item_sequence: int,
    item_type: str,
    authorized_quantity: Decimal,
    notes: str,
    glosa_sequences: list[int],
    username: str,
) -> None:
    cursor = connection.cursor()
    try:
        glosas_json = cursor.var(oracledb.DB_TYPE_CLOB)
        glosas_json.setvalue(0, json.dumps(glosa_sequences, separators=(",", ":")))
        cursor.callproc(
            "INTERFACE_AUDITORIA_AUTORIZACOES_PCK.SALVAR_DECISAO_COBRANCA",
            [
                analysis_number,
                account_number,
                procedure_account_id,
                material_account_id,
                source_analysis_number,
                guide_sequence,
                guide_item_sequence,
                item_type,
                authorized_quantity,
                notes,
                glosas_json,
                username,
            ],
        )
    except oracledb.DatabaseError as error:
        connection.rollback()
        message = str(error)
        for code, detail in {
            "ORA-20980": "O item da cobrança não corresponde à autorização antecipada carregada.",
            "ORA-20981": "A quantidade autorizada deve estar entre zero e a quantidade faturada.",
            "ORA-20982": "Informe a justificativa da decisão.",
            "ORA-20983": "A auditoria antecipada de origem não está finalizada.",
            "ORA-20984": "Uma ou mais glosas TISS não estão habilitadas para uso.",
            "ORA-20985": "Já existe uma decisão de autorização incompatível nesta análise.",
        }.items():
            if code in message:
                raise ValueError(detail) from error
        raise
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()
