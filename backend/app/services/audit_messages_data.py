"""Consultas das mensagens de auditoria enviadas e recebidas."""

from datetime import date, datetime
from typing import Any


MESSAGE_SQL = {
    "sent": """
        SELECT
            a.nr_sequencia AS sequence,
            a.nr_seq_conta AS account_number,
            a.dt_geracao AS generated_at,
            a.dt_atualizacao AS updated_at,
            a.nr_guia_tiss_prestador AS provider_guide,
            a.nr_guia_tiss_operadora AS operator_guide,
            a.nr_doc_1 AS document_number_1,
            a.nr_doc_2 AS document_number_2,
            a.nr_lote_prestador AS provider_batch,
            a.ie_tipo_auditor_origem AS origin_auditor_type,
            a.cd_auditor_origem AS origin_auditor_code,
            SUBSTR(obter_nome_pf(a.cd_auditor_origem), 1, 255) AS origin_auditor,
            SUBSTR(obter_crm_medico(a.cd_auditor_origem), 1, 255) AS origin_council_number,
            a.uf_conselho_auditor_origem AS origin_council_uf,
            a.ie_tipo_auditor_destino AS destination_auditor_type,
            a.nm_auditor_destino AS destination_auditor,
            a.nr_seq_conselho_destino AS destination_council_number,
            a.uf_conselho_auditor_destino AS destination_council_uf,
            a.ds_mensagem_auditoria AS message,
            a.ds_anexo AS attachment,
            a.ie_status AS status
        FROM pls_auditoria_envio a
        WHERE (
            (:only_selected_account = 'S' AND a.nr_seq_conta = :account_number)
            OR (
                :only_selected_account = 'N'
                AND EXISTS (
                    SELECT 1
                    FROM pls_conta conta
                    WHERE conta.nr_sequencia = a.nr_seq_conta
                      AND conta.nr_seq_analise = :audit_number
                )
            )
        )
        ORDER BY a.nr_sequencia ASC
    """,
    "received": """
        SELECT
            a.nr_sequencia AS sequence,
            a.nr_seq_conta AS account_number,
            a.dt_geracao AS generated_at,
            a.dt_atualizacao AS updated_at,
            a.nr_guia_tiss_prestador AS provider_guide,
            a.nr_guia_tiss_operadora AS operator_guide,
            a.nr_doc_1 AS document_number_1,
            a.nr_doc_2 AS document_number_2,
            a.nr_lote_prestador AS provider_batch,
            a.ie_tipo_auditor_origem AS origin_auditor_type,
            a.nm_auditor_origem AS origin_auditor,
            a.nr_seq_conselho_origem AS origin_council_number,
            a.uf_conselho_auditor_origem AS origin_council_uf,
            a.ie_tipo_auditor_destino AS destination_auditor_type,
            a.nm_auditor_destino AS destination_auditor,
            a.nr_seq_conselho_destino AS destination_council_number,
            a.uf_conselho_auditor_destino AS destination_council_uf,
            a.ds_mensagem_auditoria AS message,
            a.ds_anexo AS attachment,
            a.ie_status AS status
        FROM pls_auditoria_recebimento a
        WHERE (
            (:only_selected_account = 'S' AND a.nr_seq_conta = :account_number)
            OR (
                :only_selected_account = 'N'
                AND EXISTS (
                    SELECT 1
                    FROM pls_conta conta
                    WHERE conta.nr_sequencia = a.nr_seq_conta
                      AND conta.nr_seq_analise = :audit_number
                )
            )
        )
        ORDER BY a.nr_sequencia ASC
    """,
}


def _serialize(value: Any) -> Any:
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    return value


def get_audit_messages(
    connection: Any,
    audit_number: int,
    account_number: int,
    only_selected_account: bool,
    direction: str,
) -> list[dict[str, Any]]:
    """Retorna mensagens Tasy da conta selecionada ou de toda a análise."""
    if direction not in MESSAGE_SQL:
        raise ValueError("Direção de mensagem inválida")

    cursor = connection.cursor()
    try:
        cursor.execute(
            MESSAGE_SQL[direction],
            {
                "audit_number": audit_number,
                "account_number": account_number,
                "only_selected_account": "S" if only_selected_account else "N",
            },
        )
        columns = [column[0].lower() for column in cursor.description]
        return [
            {column: _serialize(value) for column, value in zip(columns, row)}
            for row in cursor.fetchall()
        ]
    finally:
        cursor.close()
