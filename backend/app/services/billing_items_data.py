"""Ativação e consulta das contas faturadas geradas pelo Tasy."""

from typing import Any


BILLING_ITEMS_SOURCE_SQL = """
    SELECT 1
    FROM pls_analise_conta
    WHERE nr_sequencia = :nr_seq_analise
      AND ROWNUM = 1
"""


BILLING_ITEMS_SQL = """
    SELECT DISTINCT
        item.nr_seq_conta AS nr_conta,
        item.nr_seq_guia AS nr_seq_guia,
        item.nr_seq_protocolo AS nr_seq_protocolo,
        item.nr_seq_lote_fat AS nr_seq_lote_faturamento,
        item.ds_tipo_guia,
        item.nm_prestador_exec,
        item.nr_seq_prestador_exec,
        conta.ie_status AS ie_status_conta,
        pls_obter_totais_analise(
            item.nr_seq_analise,
            item.nr_id_transacao,
            item.nr_seq_conta,
            'VL_AP'
        ) AS vl_original,
        pls_obter_totais_analise(
            item.nr_seq_analise,
            item.nr_id_transacao,
            item.nr_seq_conta,
            'VL_CL'
        ) AS vl_vigente,
        pls_obter_totais_analise(
            item.nr_seq_analise,
            item.nr_id_transacao,
            item.nr_seq_conta,
            'VL_GL'
        ) AS vl_glosado,
        SUBSTR(obter_valor_dominio(1747, guia.ie_status), 1, 255)
            AS ds_status_guia,
        TO_CHAR(guia.dt_solicitacao, 'DD/MM/RRRR') AS dt_emissao_guia
    FROM w_pls_analise_item item
    INNER JOIN pls_conta conta
        ON conta.nr_sequencia = item.nr_seq_conta
       AND conta.nr_seq_analise = item.nr_seq_analise
    LEFT JOIN pls_guia_plano guia
        ON guia.nr_sequencia = item.nr_seq_guia
    WHERE item.nr_seq_analise = :nr_seq_analise
      AND item.nr_id_transacao = :nr_id_transacao
      AND item.ie_tipo_linha = 'C'
      AND item.nr_seq_conta IS NOT NULL
    ORDER BY item.nr_seq_conta
"""


BILLING_GUIDE_ITEMS_SQL = """
    SELECT
        item.nr_seq_guia,
        item.nr_sequencia,
        TO_CHAR(item.dt_item, 'DD/MM/RRRR'),
        TO_CHAR(item.dt_item, 'HH24:MI'),
        item.ie_origem_proced,
        SUBSTR(obter_valor_dominio(30, item.ie_origem_proced), 1, 255),
        item.cd_item,
        item.ds_item,
        item.vl_unitario_apres,
        pls_obter_dados_procedimento(item.cd_procedimento, NULL, 'CDP'),
        item.qt_apresentada,
        item.vl_apresentado,
        NVL(item.qt_apresentada, 0) - NVL(item.qt_liberado, 0),
        item.vl_apresentado - item.vl_calculado,
        item.qt_liberado,
        item.vl_calculado,
        item.ie_tipo_despesa
    FROM w_pls_analise_item item
    WHERE item.nr_seq_analise = :nr_seq_analise
      AND item.nr_id_transacao = :nr_id_transacao
      AND item.ie_tipo_linha = 'IC'
      AND item.nr_seq_guia IS NOT NULL
    ORDER BY item.nr_seq_guia, item.nr_ordem_1, item.nr_ordem_2, item.nr_sequencia
"""

BILLING_HEADER_SQL = """
    SELECT ds_tipo_internacao, ds_tipo_faturamento
    FROM w_pls_analise_cabecalho
    WHERE nr_seq_analise = :nr_seq_analise
      AND nr_id_transacao = :nr_id_transacao
"""


def has_billing_items_source(connection: Any, nr_seq_analise: int) -> bool:
    """Indica se a análise já foi persistida para a ativação dos itens faturados."""
    cursor = connection.cursor()
    try:
        cursor.execute(BILLING_ITEMS_SOURCE_SQL, {"nr_seq_analise": nr_seq_analise})
        return cursor.fetchone() is not None
    finally:
        cursor.close()


def activate_billing_items(connection: Any, nr_seq_analise: int, username: str) -> int:
    """Gera os itens W do Tasy e devolve a transação criada para a análise."""
    cursor = connection.cursor()
    try:
        transaction_id = cursor.var(int)
        transaction_id.setvalue(0, 0)
        cursor.callproc(
            "pls_atualiza_tela_analise_cta",
            [
                nr_seq_analise,
                4,
                None,
                "N",
                "N",
                "S",
                username,
                "N",
                "N",
                transaction_id,
                "S",
                None,
            ],
        )
        return int(transaction_id.getvalue())
    finally:
        cursor.close()


def get_billing_items(
    connection: Any, nr_seq_analise: int, nr_id_transacao: int
) -> list[dict[str, str]]:
    cursor = connection.cursor()
    try:
        cursor.execute(
            BILLING_ITEMS_SQL,
            {
                "nr_seq_analise": nr_seq_analise,
                "nr_id_transacao": nr_id_transacao,
            },
        )
        return [
            {
                "number": str(row[0]),
                "guideNumber": str(row[1]) if row[1] is not None else "",
                "protocolNumber": str(row[2]) if row[2] is not None else "",
                "batch": str(row[3]) if row[3] is not None else "",
                "type": row[4] or "",
                "provider": row[5] or "",
                "providerId": str(row[6]) if row[6] is not None else "",
                "status": row[7] or "",
                "originalValue": row[8],
                "currentValue": row[9],
                "auditedValue": row[10],
                "guideStatus": row[11] or "",
                "issuedDate": row[12] or "",
            }
            for row in cursor.fetchall()
        ]
    finally:
        cursor.close()


def get_billing_guide_items(
    connection: Any, nr_seq_analise: int, nr_id_transacao: int
) -> list[dict[str, Any]]:
    """Retorna as linhas IC, detalhadas e agrupáveis pela guia faturada."""
    cursor = connection.cursor()
    try:
        cursor.execute(
            BILLING_GUIDE_ITEMS_SQL,
            {
                "nr_seq_analise": nr_seq_analise,
                "nr_id_transacao": nr_id_transacao,
            },
        )
        return [
            {
                "guideNumber": str(row[0]),
                "id": str(row[1]),
                "date": row[2] or "",
                "startTime": row[3] or "",
                "table": row[4] or "",
                "tableDescription": row[5] or "",
                "number": str(row[6]) if row[6] is not None else "",
                "type": (row[7] or "").strip(),
                "unitValue": row[8],
                "port": row[9] or "",
                "billedQuantity": row[10],
                "currentValue": row[11],
                "discountedItemQuantity": row[12],
                "auditedValue": row[13],
                "finalQuantity": row[14],
                "finalValue": row[15],
                "expenseType": row[16] or "",
            }
            for row in cursor.fetchall()
        ]
    finally:
        cursor.close()


def get_billing_header_data(
    connection: Any, nr_seq_analise: int, nr_id_transacao: int
) -> dict[str, str]:
    """Obtém dados do cabeçalho gerado na mesma transação dos itens faturados."""
    cursor = connection.cursor()
    try:
        cursor.execute(
            BILLING_HEADER_SQL,
            {
                "nr_seq_analise": nr_seq_analise,
                "nr_id_transacao": nr_id_transacao,
            },
        )
        row = cursor.fetchone()
        return {
            "admissionType": (row[0] or "") if row else "",
            "billingType": (row[1] or "") if row else "",
        }
    finally:
        cursor.close()
