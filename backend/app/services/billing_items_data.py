"""Ativação e consulta das contas faturadas geradas pelo Tasy."""

from typing import Any


BILLING_ITEMS_SOURCE_SQL = """
    SELECT 1
    FROM pls_analise_conta
    WHERE nr_sequencia = :nr_seq_analise
      AND ROWNUM = 1
"""


BILLING_ITEMS_SQL = """
    SELECT
        a.*,
        protocolo.nr_seq_lote_conta AS nr_lote_analise,
        TO_CHAR(lote.dt_lote, 'DD/MM/RRRR') AS dt_criacao_lote,
        TO_CHAR(conta.dt_emissao, 'DD/MM/RRRR') AS dt_emissao_guia,
        CASE
            WHEN a.ie_tipo_linha <> 'T'
             AND a.ie_status_analise IN ('V', 'E', 'A', 'C', 'I')
                THEN a.ie_status_analise
        END AS ie_status_legenda,
        0 AS ie_inserir,
        ' ' AS ie_inserir_check,
        ' ' AS ie_alt_item,
        ' ' AS ie_pend_grupo_tela,
        TO_NUMBER(DECODE(a.ie_tipo_linha, 'T', NULL, a.vl_apresentado - a.vl_calculado)) AS vl_diferenca,
        (
            SELECT MAX(b.nr_seq_nota_cobranca)
            FROM pls_conta b
            WHERE b.nr_sequencia = a.nr_seq_conta
        ) AS nr_seq_nota_cobranca,
        SUBSTR(NVL(obter_valor_dominio(3259, a.tp_rede_min), ''), 1, 255) AS ds_rede_min,
        NVL(DECODE(NVL(a.ie_status_item, 'X'), 'S', 0, 'L', 0, 'D', 0, 'M', 0, a.vl_apresentado), 0) AS vl_pendente,
        NVL(DECODE(NVL(a.ie_status_item, 'X'), 'S', a.qt_apresentada, 'L', a.qt_apresentada, 0), 0) AS qt_item_apresentado,
        NVL(DECODE(NVL(a.ie_status_item, 'X'), 'S', a.qt_liberado, 'L', a.qt_liberado, 0), 0) AS qt_item_liberado,
        SUBSTR(obter_valor_dominio(30, a.ie_origem_proced), 1, 255) AS ds_origem_proced,
        pls_obter_dados_procedimento(a.cd_procedimento, NULL, 'CDP') AS cd_porte,
        guia.cd_guia_prestador,
        CASE
            WHEN guia.ie_consulta_urgencia = 'S' THEN 'Sim'
            ELSE 'Não'
        END AS ie_consulta_urgencia,
        pls_obter_totais_analise(a.nr_seq_analise, a.nr_id_transacao, a.nr_seq_conta, 'VL_AP') AS vl_apresentado_f,
        pls_obter_totais_analise(a.nr_seq_analise, a.nr_id_transacao, a.nr_seq_conta, 'VL_GL') AS vl_glosa_f,
        pls_obter_totais_analise(a.nr_seq_analise, a.nr_id_transacao, a.nr_seq_conta, 'VL_LB') AS vl_liberado_f,
        pls_obter_totais_analise(a.nr_seq_analise, a.nr_id_transacao, a.nr_seq_conta, 'VL_CL') AS vl_calculado_f,
        pls_obter_totais_analise(a.nr_seq_analise, a.nr_id_transacao, a.nr_seq_conta, 'QT_AP') AS qt_item_apresentado_f,
        pls_obter_totais_analise(a.nr_seq_analise, a.nr_id_transacao, a.nr_seq_conta, 'QT_LB') AS qt_item_liberado_f,
        pls_obter_totais_analise(a.nr_seq_analise, a.nr_id_transacao, a.nr_seq_conta, 'VL_PD') AS vl_pendente_f
    FROM w_pls_analise_item a
    LEFT JOIN pls_guia_plano guia
        ON guia.nr_sequencia = a.nr_seq_guia
    INNER JOIN pls_conta conta
        ON conta.nr_sequencia = a.nr_seq_conta
    LEFT JOIN pls_protocolo_conta protocolo
        ON protocolo.nr_sequencia = a.nr_seq_protocolo
    LEFT JOIN pls_lote_protocolo_conta lote
        ON lote.nr_sequencia = protocolo.nr_seq_lote_conta
    WHERE a.nr_seq_analise = :nr_seq_analise
      AND a.nr_id_transacao = :nr_id_transacao
      AND a.ie_tipo_linha = 'C'
      AND a.nr_seq_conta IS NOT NULL
    ORDER BY a.nr_ordem_1, a.nr_ordem_2
"""


BILLING_GENERAL_ITEMS_SQL = """
    WITH itens AS (
        SELECT a.*
        FROM w_pls_analise_item a
        WHERE a.nr_seq_analise = :nr_seq_analise
          AND a.nr_id_transacao = :nr_id_transacao
          AND a.ie_tipo_linha = 'IC'
          AND a.nr_seq_conta IS NOT NULL
    ),
    codigos_procedimento AS (
        SELECT DISTINCT cd_procedimento, ie_origem_proced
        FROM itens
        WHERE cd_procedimento IS NOT NULL
    ),
    procedimentos_hemoterapicos AS (
        SELECT DISTINCT p.cd_procedimento, p.ie_origem_proced
        FROM prescr_procedimento p
        INNER JOIN codigos_procedimento c
            ON c.cd_procedimento = p.cd_procedimento
           AND NVL(c.ie_origem_proced, -1) = NVL(p.ie_origem_proced, -1)
        WHERE p.nr_seq_solic_sangue IS NOT NULL
    )
    SELECT
        a.*,
        CASE
            WHEN hm.cd_procedimento IS NOT NULL THEN 'HM'
            ELSE 'P'
        END AS ie_tipo_procedimento,
        0 AS ie_inserir,
        ' ' AS ie_inserir_check,
        ' ' AS ie_alt_item,
        ' ' AS ie_pend_grupo_tela,
        TO_NUMBER(DECODE(a.ie_tipo_linha, 'T', NULL, a.vl_apresentado - a.vl_calculado)) AS vl_diferenca,
        (
            SELECT MAX(b.nr_seq_nota_cobranca)
            FROM pls_conta b
            WHERE b.nr_sequencia = a.nr_seq_conta
        ) AS nr_seq_nota_cobranca,
        SUBSTR(NVL(obter_valor_dominio(3259, a.tp_rede_min), ''), 1, 255) AS ds_rede_min,
        NVL(DECODE(NVL(a.ie_status_item, 'X'), 'S', 0, 'L', 0, 'D', 0, 'M', 0, a.vl_apresentado), 0) AS vl_pendente,
        NVL(DECODE(NVL(a.ie_status_item, 'X'), 'S', a.qt_apresentada, 'L', a.qt_apresentada, 0), 0) AS qt_item_apresentado,
        NVL(DECODE(NVL(a.ie_status_item, 'X'), 'S', a.qt_liberado, 'L', a.qt_liberado, 0), 0) AS qt_item_liberado,
        SUBSTR(obter_valor_dominio(30, a.ie_origem_proced), 1, 255) AS ds_origem_proced,
        pls_obter_dados_procedimento(a.cd_procedimento, NULL, 'CDP') AS cd_porte,
        guia.cd_guia_prestador,
        CASE
            WHEN guia.ie_consulta_urgencia = 'S' THEN 'Sim'
            ELSE 'Não'
        END AS ie_consulta_urgencia,
        pls_obter_totais_analise(a.nr_seq_analise, a.nr_id_transacao, a.nr_seq_conta, 'VL_AP') AS vl_apresentado_f,
        pls_obter_totais_analise(a.nr_seq_analise, a.nr_id_transacao, a.nr_seq_conta, 'VL_GL') AS vl_glosa_f,
        pls_obter_totais_analise(a.nr_seq_analise, a.nr_id_transacao, a.nr_seq_conta, 'VL_LB') AS vl_liberado_f,
        pls_obter_totais_analise(a.nr_seq_analise, a.nr_id_transacao, a.nr_seq_conta, 'VL_CL') AS vl_calculado_f,
        pls_obter_totais_analise(a.nr_seq_analise, a.nr_id_transacao, a.nr_seq_conta, 'QT_AP') AS qt_item_apresentado_f,
        pls_obter_totais_analise(a.nr_seq_analise, a.nr_id_transacao, a.nr_seq_conta, 'QT_LB') AS qt_item_liberado_f,
        pls_obter_totais_analise(a.nr_seq_analise, a.nr_id_transacao, a.nr_seq_conta, 'VL_PD') AS vl_pendente_f
    FROM itens a
    LEFT JOIN procedimentos_hemoterapicos hm
        ON hm.cd_procedimento = a.cd_procedimento
       AND NVL(hm.ie_origem_proced, -1) = NVL(a.ie_origem_proced, -1)
    LEFT JOIN pls_guia_plano guia
        ON guia.nr_sequencia = a.nr_seq_guia
    ORDER BY a.nr_ordem_1, a.nr_ordem_2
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
    connection: Any,
    nr_seq_analise: int,
    nr_id_transacao: int,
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
        columns = [column[0].lower() for column in cursor.description]
        return [
            {
                "number": str(result["nr_seq_conta"]),
                "guideNumber": str(result["cd_guia"] or ""),
                "guideSequence": str(result["nr_seq_guia"] or ""),
                "protocolNumber": str(result["nr_seq_protocolo"] or ""),
                "batch": str(result["nr_lote_analise"] or ""),
                "lotCreationDate": result["dt_criacao_lote"] or "",
                "type": result["ds_tipo_guia"] or "",
                "provider": result["nm_prestador_exec"] or "",
                "providerId": str(result["nr_seq_prestador_exec"] or ""),
                "status": result["ie_status_analise"] or "",
                "statusLegend": result["ie_status_legenda"] or "",
                "originalValue": result["vl_apresentado_f"],
                "currentValue": result["vl_calculado_f"],
                "auditedValue": result["vl_glosa_f"],
                "releasedValue": result["vl_liberado_f"],
                "guideStatus": "",
                "issuedDate": result["dt_emissao_guia"] or "",
            }
            for result in (dict(zip(columns, row)) for row in cursor.fetchall())
        ]
    finally:
        cursor.close()


def get_billing_general_items(
    connection: Any, nr_seq_analise: int, nr_id_transacao: int
) -> list[dict[str, Any]]:
    """Retorna todos os IC para a subaba Conta geral, conforme ativação do Tasy."""
    cursor = connection.cursor()
    try:
        cursor.execute(
            BILLING_GENERAL_ITEMS_SQL,
            {"nr_seq_analise": nr_seq_analise, "nr_id_transacao": nr_id_transacao},
        )
        columns = [column[0].lower() for column in cursor.description]
        return [
            {
                "accountNumber": str(result["nr_seq_conta"] or ""),
                "guideNumber": str(result["cd_guia"] or ""),
                "id": str(result["nr_sequencia"]),
                "date": result["dt_item"].strftime("%d/%m/%Y") if result["dt_item"] else "",
                "startTime": result["dt_item"].strftime("%H:%M") if result["dt_item"] else "",
                "table": result["ie_origem_proced"] or "",
                "tableDescription": result.get("ds_origem_proced") or "",
                "number": str(result["cd_item"] or ""),
                "type": (result["ds_item"] or "").strip(),
                "unitValue": result["vl_unitario_apres"],
                "port": result.get("cd_porte") or "",
                "billedQuantity": result["qt_apresentada"],
                "currentValue": result["vl_apresentado"],
                "discountedItemQuantity": (result["qt_apresentada"] or 0) - (result["qt_liberado"] or 0),
                "auditedValue": result["vl_diferenca"],
                "finalQuantity": result["qt_liberado"],
                "finalValue": result["vl_calculado"],
                "expenseType": result.get("ie_tipo_despesa") or "",
                "procedureType": result.get("ie_tipo_procedimento") or "P",
                "materialAccountId": str(result.get("nr_seq_conta_mat") or ""),
                "procedureAccountId": str(result.get("nr_seq_conta_proc") or ""),
                "procedureParticipantId": str(result.get("nr_seq_proc_partic") or ""),
                "providerGuideNumber": str(result.get("cd_guia_prestador") or ""),
                "urgency": result.get("ie_consulta_urgencia") or "Não",
            }
            for result in (dict(zip(columns, row)) for row in cursor.fetchall())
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
