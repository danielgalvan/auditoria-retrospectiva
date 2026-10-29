"""Consultas de ocorrências, pareceres e histórico da auditoria."""

from typing import Any

import oracledb


def get_audit_occurrences(
    connection: Any, nr_seq_analise: int, nr_seq_conta: int
) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    result = cursor.var(oracledb.CURSOR)
    source = None
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_OCORRENCIAS",
            [nr_seq_analise, nr_seq_conta, result],
        )
        source = result.getvalue()
        return [
            {
                "id": str(row[0] or "").strip(),
                "active": str(row[1] or "").strip().upper() == "A",
                "status": str(row[2] or "Não informado").strip(),
                "description": str(row[3] or "").strip(),
                "type": str(row[4] or "").strip() if len(row) > 4 else "",
                "code": str(row[5] or "").strip() if len(row) > 5 else "",
                "procedureAccountId": str(row[6])
                if len(row) > 6 and row[6] is not None
                else None,
                "materialAccountId": str(row[7])
                if len(row) > 7 and row[7] is not None
                else None,
                "procedureParticipantId": str(row[8])
                if len(row) > 8 and row[8] is not None
                else None,
            }
            for row in source.fetchall()
        ]
    finally:
        if source is not None:
            source.close()
        cursor.close()


def get_audit_item_opinions(
    connection: Any,
    nr_seq_analise: int,
    nr_seq_conta_proc: int | None = None,
    nr_seq_conta_mat: int | None = None,
    nr_seq_proc_partic: int | None = None,
) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    result = cursor.var(oracledb.CURSOR)
    source = None
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_PARECERES_ITEM",
            [
                nr_seq_analise,
                nr_seq_conta_proc,
                nr_seq_conta_mat,
                nr_seq_proc_partic,
                result,
            ],
        )
        source = result.getvalue()
        return [
            {
                "opinion": _oracle_text(row[0]),
                "group": _oracle_text(row[1]),
                "auditor": _oracle_text(row[2]),
                "createdAt": row[3],
            }
            for row in source.fetchall()
        ]
    finally:
        if source is not None:
            source.close()
        cursor.close()


def get_audit_item_history(
    connection: Any,
    nr_seq_analise: int,
    nr_seq_conta_proc: int | None = None,
    nr_seq_conta_mat: int | None = None,
    nr_seq_proc_partic: int | None = None,
) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    result = None
    source = None
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_OCORRENCIAS_PCK.OBTER_HISTORICO_ITEM",
            [
                nr_seq_analise,
                nr_seq_conta_proc,
                nr_seq_conta_mat,
                nr_seq_proc_partic,
                result,
            ],
        )
        source = result.getvalue()
        return [
            {
                "historyType": _oracle_text(row[0]).strip(),
                "updatedAt": row[1],
                "username": _oracle_text(row[2]).strip(),
                "group": _oracle_text(row[3]).strip(),
                "summary": _oracle_text(row[4]).strip(),
                "sequence": str(row[5] or ""),
                "observation": _oracle_text(row[6]).strip(),
                "itemType": _oracle_text(row[7]).strip(),
            }
            for row in source.fetchall()
        ]
    except oracledb.DatabaseError as error:
        if "ORA-20950" in str(error):
            raise ValueError(
                "Informe exatamente um identificador de procedimento, material ou participante."
            ) from error
        raise
    finally:
        if source is not None:
            source.close()
        cursor.close()


def get_audit_account_opinions(
    connection: Any, nr_seq_analise: int, nr_seq_conta: int
) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    result = cursor.var(oracledb.CURSOR)
    source = None
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_PARECERES_CONTA",
            [nr_seq_analise, nr_seq_conta, result],
        )
        source = result.getvalue()
        return [
            {
                "opinion": _oracle_text(row[0]),
                "group": _oracle_text(row[1]),
                "auditor": _oracle_text(row[2]),
                "createdAt": row[3],
            }
            for row in source.fetchall()
        ]
    finally:
        if source is not None:
            source.close()
        cursor.close()


def get_audit_occurrence_observation(
    connection: Any, nr_seq_analise: int, nr_seq_conta: int, nr_sequencia: int
) -> dict[str, str] | None:
    cursor = connection.cursor()
    result = cursor.var(oracledb.CURSOR)
    source = None
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_OBSERVACAO_GLOSA_OCORRENCIA",
            [nr_seq_analise, nr_seq_conta, nr_sequencia, result],
        )
        source = result.getvalue()
        row = source.fetchone()
        if row is None:
            return None
        return {
            "observation": _oracle_text(row[0]),
            "clientDocumentation": _oracle_text(row[1]),
        }
    finally:
        if source is not None:
            source.close()
        cursor.close()


def _oracle_text(value: Any) -> str:
    if value is None:
        return ""
    if hasattr(value, "read"):
        value = value.read()
    return str(value)
