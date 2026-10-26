"""Ativação e consultas de itens faturados delegadas ao Oracle."""

from typing import Any
import oracledb

from app.database.oracle_cursor import cursor_column_names, cursor_rows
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
        columns = cursor_column_names(result_cursor)
        if not columns:
            return columns, result_cursor.fetchall()
        return columns, cursor_rows(result_cursor, columns)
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


def _get_material_item_details(
    connection: Any, rows: list[dict[str, Any]]
) -> dict[str, dict[str, str]]:
    material_sequences = sorted(
        {
            int(row["nr_seq_conta_mat"])
            for row in rows
            if row.get("nr_seq_conta_mat")
        }
    )
    if not material_sequences:
        return {}

    details: dict[str, dict[str, str]] = {}
    cursor = connection.cursor()
    try:
        for offset in range(0, len(material_sequences), 900):
            sequences = material_sequences[offset : offset + 900]
            binds = {f"sequence_{index}": value for index, value in enumerate(sequences)}
            placeholders = ", ".join(f":sequence_{index}" for index in range(len(sequences)))
            cursor.execute(
                f"""
                SELECT material.NR_SEQUENCIA,
                       material.CD_MATERIAL_IMP,
                       material.DS_MATERIAL_IMP,
                       tabela.DS_TABELA,
                       tabela.CD_TABELA_XML,
                       material.DT_INICIO_ATEND,
                       material.DT_FIM_ATEND
                  FROM PLS_CONTA_MAT material
                  LEFT JOIN TISS_TIPO_TABELA tabela
                    ON tabela.NR_SEQUENCIA = material.NR_SEQ_TISS_TABELA
                 WHERE material.NR_SEQUENCIA IN ({placeholders})
                """,
                binds,
            )
            for (
                sequence,
                code,
                description,
                table_description,
                table_code,
                start_datetime,
                end_datetime,
            ) in cursor.fetchall():
                table_label = (
                    str(table_description or "").strip().partition(" - ")[0].strip()
                )
                details[str(sequence)] = {
                    "number": str(code or "").strip(),
                    "description": str(description or "").strip(),
                    "table": table_label or str(table_code or "").strip(),
                    "startDateTime": _format_datetime(start_datetime),
                    "endDateTime": _format_datetime(end_datetime),
                }
    finally:
        cursor.close()

    return details


def _format_datetime(value: Any) -> str:
    if value is None:
        return ""
    if hasattr(value, "strftime"):
        return value.strftime("%d/%m/%Y %H:%M")
    return str(value).strip()


def _is_missing_item_description(description: str) -> bool:
    return not description or description.casefold() == "não encontrado"


def _get_procedure_execution_datetime_details(
    connection: Any, rows: list[dict[str, Any]]
) -> dict[str, dict[str, str]]:
    procedure_sequences = sorted(
        {
            int(row["nr_seq_conta_proc"])
            for row in rows
            if row.get("nr_seq_conta_proc")
        }
    )
    if not procedure_sequences:
        return {}

    details: dict[str, dict[str, str]] = {}
    cursor = connection.cursor()
    try:
        for offset in range(0, len(procedure_sequences), 900):
            sequences = procedure_sequences[offset : offset + 900]
            binds = {
                f"sequence_{index}": value for index, value in enumerate(sequences)
            }
            placeholders = ", ".join(
                f":sequence_{index}" for index in range(len(sequences))
            )
            cursor.execute(
                f"""
                SELECT NR_SEQUENCIA, DT_INICIO_PROC, DT_FIM_PROC
                  FROM PLS_CONTA_PROC
                 WHERE NR_SEQUENCIA IN ({placeholders})
                """,
                binds,
            )
            for sequence, start_datetime, end_datetime in cursor.fetchall():
                details[str(sequence)] = {
                    "startDateTime": _format_datetime(start_datetime),
                    "endDateTime": _format_datetime(end_datetime),
                }
    finally:
        cursor.close()

    return details


def get_billing_general_items(
    connection: Any, nr_seq_analise: int, nr_id_transacao: int
) -> list[dict[str, Any]]:
    _, rows = _fetch(connection, "OBTER_CONTA_GERAL", nr_seq_analise, nr_id_transacao)
    material_details = _get_material_item_details(connection, rows)
    procedure_datetime_details = _get_procedure_execution_datetime_details(
        connection, rows
    )
    result = []
    for r in rows:
        dt = r.get("dt_item")
        expense_type = str(r.get("ie_tipo_despesa") or "")
        number = str(r.get("cd_item") or "")
        description = (r.get("ds_item") or "").strip()
        table = r.get("ie_origem_proced") or ""
        imported_item = str(r.get("ds_item_importacao") or "").strip()
        imported_code, separator, imported_description = imported_item.partition(" - ")
        procedure_details = procedure_datetime_details.get(
            str(r.get("nr_seq_conta_proc") or ""), {}
        )
        material_details_for_item = material_details.get(
            str(r.get("nr_seq_conta_mat") or ""), {}
        )

        if expense_type == "4":
            if not number:
                number = str(r.get("cd_procedimento") or imported_code).strip()
            if _is_missing_item_description(description):
                description = imported_description.strip() if separator else imported_item
            if not table:
                table = "—"
        elif r.get("nr_seq_conta_mat"):
            material = material_details.get(str(r["nr_seq_conta_mat"]), {})
            if not number:
                number = material.get("number") or imported_code.strip()
            if _is_missing_item_description(description):
                description = material.get("description") or (
                    imported_description.strip() if separator else imported_item
                )
            table = material.get("table") or "—"

        billed_quantity = r.get("qt_apresentada") or 0
        discounted_quantity = r.get("qt_resumo_item_glosado") or 0
        authorized_quantity = r.get("qt_resumo_item_autorizado") or 0
        pending_quantity = max(
            0, billed_quantity - discounted_quantity - authorized_quantity
        )
        item = {
            "accountNumber": str(r.get("nr_seq_conta") or ""),
            "guideNumber": str(r.get("cd_guia") or ""),
            "id": str(r.get("nr_sequencia") or ""),
            "date": dt.strftime("%d/%m/%Y") if dt else "",
            "startTime": dt.strftime("%H:%M") if dt else "",
            "table": table,
            "tableDescription": (
                "" if r.get("nr_seq_conta_mat") else r.get("ds_origem_proced") or ""
            ),
            "number": number,
            "type": description,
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
            "expenseType": expense_type,
            "procedureType": r.get("ie_tipo_procedimento") or "P",
            "isHonorarium": str(r.get("ie_honorario") or "N").upper() == "S",
            "materialAccountId": str(r.get("nr_seq_conta_mat") or ""),
            "procedureAccountId": str(r.get("nr_seq_conta_proc") or ""),
            "procedureParticipantId": str(r.get("nr_seq_proc_partic") or ""),
            "occurrenceCount": int(r.get("qt_ocorrencias") or 0),
            "providerGuideNumber": str(r.get("cd_guia_prestador") or ""),
            "network": str(r.get("ds_rede") or "").strip(),
            "urgency": r.get("ie_consulta_urgencia") or "Não",
        }
        if procedure_details:
            item.update(
                {
                    "procedureStartDateTime": procedure_details.get("startDateTime", ""),
                    "procedureEndDateTime": procedure_details.get("endDateTime", ""),
                }
            )
        if material_details_for_item:
            item.update(
                {
                    "materialStartDateTime": material_details_for_item.get(
                        "startDateTime", ""
                    ),
                    "materialEndDateTime": material_details_for_item.get(
                        "endDateTime", ""
                    ),
                }
            )
        result.append(item)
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
