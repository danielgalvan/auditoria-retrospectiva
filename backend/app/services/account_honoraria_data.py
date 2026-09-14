"""Consulta honorários médicos na mesma transação usada pela tela Tasy."""

from typing import Any


ACCOUNT_HONORARIA_SQL = """
    SELECT
        a.nr_sequencia AS nr_seq_honorario,
        a.nr_seq_conta,
        COALESCE(guia.cd_guia, conta.cd_guia, TO_CHAR(a.nr_seq_guia)) AS cd_guia,
        a.nr_seq_conta_proc,
        a.cd_procedimento,
        a.ds_item AS ds_procedimento,
        a.nm_prestador_exec,
        a.cd_grau_partic_tiss,
        a.ds_grau_partic,
        a.qt_liberado,
        NVL(a.vl_liberado_hi, 0) + NVL(a.vl_glosa_hi, 0) AS vl_apresentado_hi,
        NVL(a.vl_glosa_hi, 0) AS vl_glosa_hi,
        NVL(a.vl_liberado_hi, 0) AS vl_liberado_hi
    FROM w_pls_analise_item a
    INNER JOIN pls_conta conta
        ON conta.nr_sequencia = a.nr_seq_conta
    LEFT JOIN pls_guia_plano guia
        ON guia.nr_sequencia = COALESCE(a.nr_seq_guia, conta.nr_seq_guia)
    WHERE a.nr_seq_analise = :nr_seq_analise
      AND a.nr_id_transacao = :nr_id_transacao
      AND a.nr_seq_conta = :nr_seq_conta
      AND a.ie_tipo_despesa = '1'
      AND a.ie_tipo_linha = 'IC'
      AND a.nr_seq_conta_proc IS NOT NULL
      AND a.nr_seq_proc_partic IS NULL
      AND NVL(a.vl_liberado_hi, 0) > 0
    ORDER BY a.nr_ordem_1, a.nr_ordem_2
"""


def get_account_honoraria(
    connection: Any,
    nr_seq_analise: int,
    nr_id_transacao: int,
    nr_seq_conta: int,
) -> list[dict[str, Any]]:
    """Retorna procedimentos com honorário médico liberado na transação atual."""
    cursor = connection.cursor()
    try:
        cursor.execute(
            ACCOUNT_HONORARIA_SQL,
            {
                "nr_seq_analise": nr_seq_analise,
                "nr_id_transacao": nr_id_transacao,
                "nr_seq_conta": nr_seq_conta,
            },
        )
        columns = [column[0].lower() for column in cursor.description]
        return [
            {
                "id": str(row["nr_seq_honorario"]),
                "accountNumber": str(row["nr_seq_conta"] or ""),
                "guideNumber": str(row["cd_guia"] or "Não informada"),
                "guideLabel": "Honorários",
                "procedureAccountId": str(row["nr_seq_conta_proc"] or ""),
                "procedureCode": str(row.get("cd_procedimento") or ""),
                "procedureDescription": (row.get("ds_procedimento") or "").strip(),
                "professionalName": (row.get("nm_prestador_exec") or "").strip(),
                "participationDegree": (row.get("ds_grau_partic") or "").strip(),
                "participationCode": str(row.get("cd_grau_partic_tiss") or ""),
                "billedQuantity": row.get("qt_liberado") or 1,
                "currentValue": row.get("vl_apresentado_hi"),
                "auditedValue": row.get("vl_glosa_hi"),
                "finalValue": row.get("vl_liberado_hi"),
            }
            for row in (dict(zip(columns, values)) for values in cursor.fetchall())
        ]
    finally:
        cursor.close()
