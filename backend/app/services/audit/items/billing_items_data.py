"""Ativação e consultas de itens faturados delegadas ao Oracle."""

from typing import Any
import oracledb

from app.services.common.oracle_values import scalar_out


def has_billing_items_source(connection: Any, nr_seq_analise: int) -> bool:
    cursor = connection.cursor()
    output = cursor.var(str)
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_ITENS_PCK.POSSUI_ORIGEM", [nr_seq_analise, output]
        )
        return output.getvalue() == "S"
    finally:
        cursor.close()


def activate_billing_items(connection: Any, nr_seq_analise: int, username: str) -> int:
    cursor = connection.cursor()
    try:
        output = cursor.var(int)
        cursor.callproc(
            "INTERFACE_AUDITORIA_ITENS_PCK.ATIVAR", [nr_seq_analise, username, output]
        )
        return int(scalar_out(output.getvalue()))
    finally:
        cursor.close()


def _fetch(
    connection: Any, procedure: str, nr_seq_analise: int, nr_id_transacao: int
) -> tuple[list[str], list[dict[str, Any]]]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            f"INTERFACE_AUDITORIA_ITENS_PCK.{procedure}",
            [nr_seq_analise, nr_id_transacao, output],
        )
        result_cursor = output.getvalue()
        columns = [column[0].lower() for column in result_cursor.description]
        rows = result_cursor.fetchall()
        return columns, [dict(zip(columns, row)) for row in rows] if columns else rows
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def get_billing_items(
    connection: Any, nr_seq_analise: int, nr_id_transacao: int
) -> list[dict[str, Any]]:
    _, rows = _fetch(connection, "OBTER_ITENS", nr_seq_analise, nr_id_transacao)
    return [
        {
            "number": str(r.get("nr_seq_conta") or ""),
            "guideNumber": str(r.get("cd_guia") or ""),
            "guideSequence": str(r.get("nr_seq_guia") or ""),
            "protocolNumber": str(r.get("nr_seq_protocolo") or ""),
            "batch": str(r.get("nr_lote_analise") or ""),
            "providerProtocolNumber": str(r.get("nr_protocolo_prestador") or ""),
            "lotCreationDate": r.get("dt_criacao_lote") or "",
            "periodStart": r.get("dt_inicio_faturamento") or "",
            "periodEnd": r.get("dt_fim_faturamento") or "",
            "admissionDate": r.get("dt_entrada") or "",
            "dischargeDate": r.get("dt_alta") or "",
            "type": r.get("ds_tipo_guia") or "",
            "provider": r.get("nm_prestador_exec") or "",
            "requestingProvider": str(r.get("nm_prestador_solic") or "").strip(),
            "providerId": str(r.get("nr_seq_prestador_exec") or ""),
            "status": r.get("ie_status_analise") or "",
            "statusLegend": r.get("ie_status_legenda") or "",
            "originalValue": r.get("vl_apresentado_f"),
            "currentValue": r.get("vl_calculado_f"),
            "auditedValue": r.get("vl_glosa_f"),
            "releasedValue": r.get("vl_liberado_f"),
            "guideStatus": "",
            "issuedDate": r.get("dt_emissao_guia") or "",
            "occurrenceCount": int(r.get("qt_ocorrencias") or 0),
        }
        for r in rows
    ]


def get_billing_general_items(
    connection: Any, nr_seq_analise: int, nr_id_transacao: int
) -> list[dict[str, Any]]:
    _, rows = _fetch(connection, "OBTER_CONTA_GERAL", nr_seq_analise, nr_id_transacao)
    result = []
    for r in rows:
        dt = r.get("dt_item")
        billed_quantity = r.get("qt_apresentada") or 0
        discounted_quantity = r.get("qt_resumo_item_glosado") or 0
        authorized_quantity = r.get("qt_resumo_item_autorizado") or 0
        pending_quantity = max(
            0, billed_quantity - discounted_quantity - authorized_quantity
        )
        result.append(
            {
                "accountNumber": str(r.get("nr_seq_conta") or ""),
                "guideNumber": str(r.get("cd_guia") or ""),
                "id": str(r.get("nr_sequencia") or ""),
                "date": dt.strftime("%d/%m/%Y") if dt else "",
                "startTime": dt.strftime("%H:%M") if dt else "",
                "table": r.get("ie_origem_proced") or "",
                "tableDescription": r.get("ds_origem_proced") or "",
                "number": str(r.get("cd_item") or ""),
                "type": (r.get("ds_item") or "").strip(),
                "unitValue": r.get("vl_unitario_apres"),
                "billedQuantity": r.get("qt_apresentada"),
                "currentValue": r.get("vl_apresentado"),
                "discountedItemQuantity": r.get("qt_resumo_item_glosado") or 0,
                "auditedValue": r.get("vl_diferenca"),
                "finalQuantity": r.get("qt_resumo_item_autorizado") or 0,
                "finalValue": r.get("vl_calculado"),
                "summaryBilledQuantity": r.get("qt_resumo_item_cobrado"),
                "summaryDiscountedQuantity": r.get("qt_resumo_item_glosado"),
                "summaryAuthorizedQuantity": r.get("qt_resumo_item_autorizado"),
                "pendingItemQuantity": pending_quantity,
                "isAnalyzed": pending_quantity == 0,
                "expenseType": r.get("ie_tipo_despesa") or "",
                "procedureType": r.get("ie_tipo_procedimento") or "P",
                "materialAccountId": str(r.get("nr_seq_conta_mat") or ""),
                "procedureAccountId": str(r.get("nr_seq_conta_proc") or ""),
                "procedureParticipantId": str(r.get("nr_seq_proc_partic") or ""),
                "occurrenceCount": int(r.get("qt_ocorrencias") or 0),
                "providerGuideNumber": str(r.get("cd_guia_prestador") or ""),
                "network": str(r.get("ds_rede") or "").strip(),
                "urgency": r.get("ie_consulta_urgencia") or "Não",
            }
        )
    return result


def get_billing_header_data(
    connection: Any, nr_seq_analise: int, nr_id_transacao: int
) -> dict[str, str]:
    _, rows = _fetch(connection, "OBTER_CABECALHO", nr_seq_analise, nr_id_transacao)
    row = rows[0] if rows else {}
    values = list(row.values()) if isinstance(row, dict) else list(row)
    return {
        "admissionType": (values[0] or "") if values else "",
        "billingType": (values[1] or "") if len(values) > 1 else "",
    }
