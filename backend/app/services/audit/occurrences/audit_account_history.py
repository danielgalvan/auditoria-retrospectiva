"""Consulta o histórico já registrado para a conta, sem materializar ocorrências."""

from typing import Any

from app.services.common.oracle_values import iso_date_or_none


def get_audit_account_history(
    connection: Any, nr_seq_analise: int, nr_seq_conta: int
) -> list[dict[str, Any]]:
    """Retorna eventos e observações da conta sem alterar estado no Tasy."""
    cursor = connection.cursor()
    try:
        cursor.execute(
            """
            SELECT SUBSTR(obter_valor_dominio(3870, historico.ie_tipo_historico), 1, 255),
                   historico.dt_atualizacao,
                   historico.nm_usuario,
                   SUBSTR(pls_obter_nome_grupo_auditor(historico.nr_seq_grupo), 1, 255),
                   historico.nr_sequencia,
                   historico.ds_observacao,
                   SUBSTR(
                       DECODE(historico.ie_tipo_item,
                              'P', 'Procedimento',
                              'M', 'Material',
                              '', DECODE(historico.nr_seq_ocorrencia, '', 'Glosa', 'Ocorrência')),
                       1,
                       255
                   ),
                   historico.nr_seq_ocorrencia
              FROM pls_hist_analise_conta historico
             WHERE historico.nr_seq_analise = :audit_number
               AND historico.nr_seq_conta = :account_number
             ORDER BY historico.dt_atualizacao DESC,
                      historico.nr_sequencia ASC
            """,
            {"audit_number": nr_seq_analise, "account_number": nr_seq_conta},
        )
        return [
            {
                "event": str(row[0] or "").strip(),
                "createdAt": iso_date_or_none(row[1]),
                "username": str(row[2] or "").strip(),
                "group": str(row[3] or "").strip(),
                "sequence": str(row[4] or ""),
                "observation": _oracle_text(row[5]),
                "itemType": str(row[6] or "").strip(),
                "occurrenceSequence": str(row[7] or "") if row[7] is not None else None,
            }
            for row in cursor.fetchall()
        ]
    finally:
        cursor.close()


def _oracle_text(value: Any) -> str:
    if value is None:
        return ""
    if hasattr(value, "read"):
        value = value.read()
    return str(value)
