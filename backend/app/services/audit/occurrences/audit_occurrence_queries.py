"""Consultas de ocorrências, pareceres e histórico da auditoria."""

from typing import Any

import oracledb

from app.services.common.oracle_values import iso_date_or_none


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


def get_advance_audit_billing_context(
    connection: Any,
    nr_seq_analise: int,
    nr_seq_conta: int,
    nr_seq_conta_proc: int | None = None,
    nr_seq_conta_mat: int | None = None,
) -> dict[str, Any] | None:
    """Retorna decisões antecipadas finalizadas ligadas ao item real da conta Tasy."""
    cursor = connection.cursor()
    result = cursor.var(oracledb.CURSOR)
    source = None
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_AUTORIZACOES_PCK.OBTER_DECISAO_COBRANCA",
            [nr_seq_analise, nr_seq_conta, nr_seq_conta_proc, nr_seq_conta_mat, result],
        )
        source = result.getvalue()
        decisions: dict[tuple[str, str], dict[str, Any]] = {}
        for row in source.fetchall():
            account_item_id = str(row[0] or "")
            item_type = str(row[1] or "").strip()
            key = (item_type, account_item_id)
            decision = decisions.setdefault(
                key,
                {
                    "itemType": "PROCEDIMENTO" if item_type == "P" else "MATERIAL",
                    "accountItemId": account_item_id,
                    "guideSequence": str(row[2] or ""),
                    "guideItemSequence": str(row[3] or ""),
                    "sourceAnalysisNumber": str(row[4] or ""),
                    "userDisplayName": str(row[5] or "").strip(),
                    "finalizedAt": iso_date_or_none(row[6]),
                    "requestedQuantity": row[7] or 0,
                    "authorizedQuantity": row[8] or 0,
                    "deniedQuantity": row[9] or 0,
                    "justification": str(row[10] or "").strip(),
                    "analysisNumber": str(row[11] or ""),
                    "decisionFlow": str(row[12] or "A").strip(),
                    "glosas": [],
                },
            )
            if row[13] is not None:
                decision["glosas"].append(
                    {
                        "sequence": str(row[13]),
                        "code": str(row[14] or "").strip(),
                        "description": str(row[15] or "").strip(),
                    }
                )
        return next(iter(decisions.values()), None)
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
