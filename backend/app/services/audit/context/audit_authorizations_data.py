"""Consulta de autorizações delegada ao Oracle."""

from typing import Any
import oracledb

from app.services.common.oracle_values import iso_date_or_none
from app.services.audit.context.beneficiary_data import get_beneficiary_data


def get_audit_authorizations(
    connection: Any, nr_seq_analise: int
) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    result = cursor.var(oracledb.CURSOR)
    result_cursor = None
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_AUTORIZACOES_PCK.OBTER_ANALISE",
            [nr_seq_analise, result],
        )
        result_cursor = result.getvalue()
        return [
            {
                "biometrics": row[0] or "",
                "guideNumber": str(row[1]),
                "requestNumber": str(row[2]) if row[2] is not None else "",
                "requestedAt": iso_date_or_none(row[3]),
                "authorizedAt": iso_date_or_none(row[4]),
                "injunctionNumber": str(row[5]) if row[5] is not None else "",
                "attachmentBatch": row[6] or "",
                "passwordExpiresAt": iso_date_or_none(row[7]),
            }
            for row in result_cursor.fetchall()
        ]
    finally:
        try:
            if result_cursor is not None:
                result_cursor.close()
        finally:
            cursor.close()


def get_account_guide_number(
    connection: Any, audit_number: int, account_number: int
) -> int | None:
    """Resolve a guia principal de uma conta dentro da análise informada."""
    cursor = connection.cursor()
    output = cursor.var(int)
    result_cursor = None
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_AUTORIZACOES_PCK.OBTER_GUIA_CONTA",
            [audit_number, account_number, output],
        )
        value = output.getvalue()
        if hasattr(value, "fetchone"):
            result_cursor = value
            row = result_cursor.fetchone()
            value = row[0] if row else None
        return int(value) if value is not None else None
    finally:
        try:
            if result_cursor is not None:
                result_cursor.close()
        finally:
            cursor.close()


def get_advance_audit_guides(
    connection: Any, nr_seq_analise: int, nr_id_transacao: int
) -> dict[str, list[dict[str, Any]]]:
    """Carrega guias e itens de autorização associados ao beneficiário analisado."""
    beneficiary = get_beneficiary_data(connection, nr_seq_analise, nr_id_transacao)
    if beneficiary is None or not beneficiary.get("codBeneficiario"):
        return {"guides": [], "items": [], "occurrences": []}

    cursor = connection.cursor()
    result_cursors = []
    try:
        guides_output = cursor.var(oracledb.CURSOR)
        items_output = cursor.var(oracledb.CURSOR)
        occurrences_output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_AUTORIZACOES_PCK.OBTER_AUDITORIA_ANTECIPADA",
            [
                int(beneficiary["codBeneficiario"]),
                guides_output,
                items_output,
                occurrences_output,
            ],
        )
        guide_cursor = guides_output.getvalue()
        item_cursor = items_output.getvalue()
        occurrence_cursor = occurrences_output.getvalue()
        result_cursors.extend(
            result for result in (guide_cursor, item_cursor, occurrence_cursor) if result
        )

        guide_rows = _cursor_rows(guide_cursor)
        item_rows = _cursor_rows(item_cursor)
        occurrence_rows = _cursor_rows(occurrence_cursor)

        guides = [
            {
                "sequence": str(row.get("nr_sequencia") or ""),
                "guideNumber": str(row.get("cd_guia") or "").strip(),
                "providerGuideNumber": str(row.get("cd_guia_prestador") or "").strip(),
                "guideType": str(row.get("ie_tipo_guia") or "").strip(),
                "requestedAt": iso_date_or_none(row.get("dt_solicitacao")),
                "authorizedAt": iso_date_or_none(row.get("dt_autorizacao")),
                "issuedAt": iso_date_or_none(row.get("dt_emissao")),
                "passwordExpiresAt": iso_date_or_none(row.get("dt_validade_senha")),
                "provider": str(row.get("nm_prestador_solicitante") or "").strip(),
                "status": str(row.get("ie_status") or "").strip(),
            }
            for row in guide_rows
        ]
        items = [
            {
                "guideSequence": str(row.get("nr_seq_guia") or ""),
                "id": str(row.get("nr_sequencia") or ""),
                "sourceType": str(row.get("ie_tipo_item") or "").strip(),
                "table": str(row.get("cd_tabela") or "").strip(),
                "code": str(row.get("cd_item") or "").strip(),
                "description": str(row.get("ds_item") or "").strip(),
                "category": str(row.get("categoria") or "Procedimentos").strip(),
                "requestedQuantity": row.get("qt_solicitada") or 0,
                "authorizedQuantity": row.get("qt_autorizada") or 0,
                "releasedAt": iso_date_or_none(row.get("dt_liberacao")),
                "releasedBy": str(row.get("nm_usuario_liberacao") or "").strip(),
                "status": str(row.get("ie_status") or "").strip(),
                "sourceItemId": str(row.get("nr_seq_item_origem") or ""),
                "sourceItemType": str(row.get("ie_origem_item") or "").strip(),
                "occurrences": [],
            }
            for row in item_rows
        ]
        occurrences = [
            {
                "guideSequence": str(row.get("nr_seq_guia") or ""),
                "id": str(row.get("nr_sequencia") or ""),
                "type": str(row.get("ie_tipo") or "").strip(),
                "code": str(row.get("nr_codigo") or "").strip(),
                "description": str(row.get("ds_descricao_glosa_ocor") or "").strip(),
                "group": str(row.get("ds_grupo") or "").strip(),
                "notes": str(row.get("ds_observacao") or "").strip(),
                "origin": str(row.get("ds_origem_glosa") or "").strip(),
                "ruleNumber": str(row.get("nr_regra_ocor") or "").strip(),
                "externalMessage": str(row.get("ds_msg_externa") or "").strip(),
                "linkType": str(row.get("ie_vinculo") or "").strip(),
                "procedureItemId": str(row.get("nr_seq_proc") or ""),
                "materialItemId": str(row.get("nr_seq_mat") or ""),
                "analysisStatus": "",
                "auditSequence": "",
                "auditItemSequence": "",
                "canChangeStatus": False,
            }
            for row in occurrence_rows
        ]

        _attach_active_guide_audit_occurrence_status(
            connection,
            int(beneficiary["codBeneficiario"]),
            items,
            occurrences,
        )

        occurrences_by_item: dict[tuple[str, str, str], list[dict[str, Any]]] = {}
        for occurrence in occurrences:
            source_type = "PROCEDIMENTO" if occurrence["procedureItemId"] else "MATERIAL"
            source_id = occurrence["procedureItemId"] or occurrence["materialItemId"]
            if not source_id:
                continue
            key = (occurrence["guideSequence"], source_type, source_id)
            occurrences_by_item.setdefault(key, []).append(occurrence)

        for item in items:
            key = (item["guideSequence"], item["sourceItemType"], item["sourceItemId"])
            item["occurrences"] = occurrences_by_item.get(key, [])

        return {"guides": guides, "items": items, "occurrences": occurrences}
    finally:
        for result_cursor in result_cursors:
            result_cursor.close()
        cursor.close()


def _cursor_rows(result_cursor: Any) -> list[dict[str, Any]]:
    if result_cursor is None:
        return []
    columns = [column[0].lower() for column in result_cursor.description]
    return [dict(zip(columns, row)) for row in result_cursor.fetchall()]


def _attach_active_guide_audit_occurrence_status(
    connection: Any,
    beneficiary_id: int,
    items: list[dict[str, Any]],
    occurrences: list[dict[str, Any]],
) -> None:
    """Relaciona alertas da guia com as linhas da auditoria Tasy ainda aberta."""
    if not items or not occurrences:
        return

    cursor = connection.cursor()
    try:
        cursor.execute(
            """
            SELECT audit_hdr.nr_seq_guia,
                   audit_hdr.nr_sequencia,
                   audit_item.nr_sequencia,
                   audit_item.nr_seq_proc_origem,
                   audit_item.nr_seq_mat_origem,
                   audit_occurrence.nr_seq_glosa,
                   audit_occurrence.nr_seq_ocorrencia_benef,
                   audit_occurrence.ie_status
              FROM pls_auditoria audit_hdr
              JOIN pls_auditoria_item audit_item
                ON audit_item.nr_seq_auditoria = audit_hdr.nr_sequencia
              LEFT JOIN pls_analise_ocor_glosa_aut audit_occurrence
                ON audit_occurrence.nr_seq_aud_item = audit_item.nr_sequencia
             WHERE audit_hdr.nr_seq_segurado = :beneficiary_id
               AND audit_hdr.dt_liberacao IS NULL
            """,
            beneficiary_id=beneficiary_id,
        )
        rows = cursor.fetchall()
    finally:
        cursor.close()

    latest_audit_by_guide: dict[str, int] = {}
    for row in rows:
        guide_sequence = str(row[0] or "")
        audit_sequence = int(row[1] or 0)
        latest_audit_by_guide[guide_sequence] = max(
            latest_audit_by_guide.get(guide_sequence, 0), audit_sequence
        )

    audit_items_by_source: dict[tuple[str, str, str], tuple[str, int]] = {}
    statuses_by_source_occurrence: dict[tuple[str, str, str, str, str], str] = {}
    for row in rows:
        guide_sequence = str(row[0] or "")
        audit_sequence = int(row[1] or 0)
        if audit_sequence != latest_audit_by_guide.get(guide_sequence):
            continue

        audit_item_sequence = str(row[2] or "")
        procedure_item_id = str(row[3] or "")
        material_item_id = str(row[4] or "")
        if procedure_item_id:
            source_type, source_item_id = "PROCEDIMENTO", procedure_item_id
        elif material_item_id:
            source_type, source_item_id = "MATERIAL", material_item_id
        else:
            continue

        item_key = (guide_sequence, source_type, source_item_id)
        audit_items_by_source[item_key] = (audit_item_sequence, audit_sequence)

        occurrence_id = str(row[5] or "")
        occurrence_type = "G"
        if not occurrence_id:
            occurrence_id = str(row[6] or "")
            occurrence_type = "O"
        if occurrence_id and row[7] is not None:
            statuses_by_source_occurrence[
                (*item_key, occurrence_type, occurrence_id)
            ] = str(row[7] or "").strip().upper()

    for item in items:
        item_key = (
            str(item["guideSequence"]),
            str(item["sourceType"]),
            str(item["sourceItemId"]),
        )
        audit_item = audit_items_by_source.get(item_key)
        if audit_item:
            item["auditSequence"] = str(audit_item[1])
            item["auditItemSequence"] = audit_item[0]

    for occurrence in occurrences:
        source_type = "PROCEDIMENTO" if occurrence["procedureItemId"] else "MATERIAL"
        source_item_id = occurrence["procedureItemId"] or occurrence["materialItemId"]
        item_key = (str(occurrence["guideSequence"]), source_type, str(source_item_id))
        audit_item = audit_items_by_source.get(item_key)
        if audit_item:
            occurrence["auditSequence"] = str(audit_item[1])
            occurrence["auditItemSequence"] = audit_item[0]
            status_key = (*item_key, occurrence["type"], str(occurrence["id"]))
            status = statuses_by_source_occurrence.get(status_key)
            if status is not None:
                occurrence["analysisStatus"] = status
                occurrence["canChangeStatus"] = True
