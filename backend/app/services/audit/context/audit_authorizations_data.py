"""Consulta autorizações e seus vínculos com guias da análise."""

from typing import Any
import oracledb

from app.database.oracle_cursor import cursor_rows
from app.services.common.oracle_values import iso_date_or_none
from app.services.audit.context.beneficiary_data import get_beneficiary_data


def get_audit_authorizations(
    connection: Any, nr_seq_analise: int
) -> list[dict[str, Any]]:
    """Obtém autorizações vinculadas a cada guia incluída na análise."""
    cursor = connection.cursor()
    try:
        cursor.execute(
            """
            SELECT DECODE(requisicao.ds_biometria, NULL,
                          obter_desc_expressao(943200, NULL), 'Sim'),
                   guia.cd_guia,
                   requisicao.nr_seq_requisicao,
                   guia.dt_solicitacao,
                   guia.dt_autorizacao,
                   (SELECT MAX(liminar.nr_liminar)
                      FROM pls_req_liminar_judicial liminar
                     WHERE liminar.nr_seq_requisicao = requisicao.nr_seq_requisicao),
                   DECODE(SUBSTR(pls_obter_se_lote_anexo_guia(guia.nr_sequencia), 1, 1),
                          'S', 'Sim', obter_desc_expressao(943200, NULL)),
                   guia.dt_validade_senha
              FROM pls_guia_plano guia
              LEFT JOIN pls_execucao_requisicao requisicao
                ON requisicao.nr_seq_guia = guia.nr_sequencia
             WHERE EXISTS (
                     SELECT 1
                       FROM pls_conta conta
                      WHERE conta.nr_seq_analise = :nr_seq_analise
                        AND conta.nr_seq_guia IS NOT NULL
                        AND (guia.nr_sequencia = conta.nr_seq_guia
                             OR guia.nr_seq_guia_principal = conta.nr_seq_guia)
                   )
               AND guia.ie_status <> '3'
             ORDER BY guia.nr_sequencia
            """,
            {"nr_seq_analise": nr_seq_analise},
        )
        return [
            {
                "biometrics": row[0] or "",
                "guideNumber": str(row[1]) if row[1] is not None else "",
                "requestNumber": str(row[2]) if row[2] is not None else "",
                "requestedAt": iso_date_or_none(row[3]),
                "authorizedAt": iso_date_or_none(row[4]),
                "injunctionNumber": str(row[5]) if row[5] is not None else "",
                "attachmentBatch": row[6] or "",
                "passwordExpiresAt": iso_date_or_none(row[7]),
            }
            for row in cursor.fetchall()
        ]
    finally:
        cursor.close()


def get_advance_audit_guides(
    connection: Any, nr_seq_analise: int, nr_id_transacao: int
) -> dict[str, list[dict[str, Any]]]:
    """Carrega guias e itens de autorização associados ao beneficiário analisado."""
    beneficiary = get_beneficiary_data(connection, nr_seq_analise, nr_id_transacao)
    if beneficiary is None or not beneficiary.get("codBeneficiario"):
        return {"guides": [], "items": [], "occurrences": [], "glosas": []}

    cursor = connection.cursor()
    result_cursors = []
    try:
        guides_output = cursor.var(oracledb.CURSOR)
        items_output = cursor.var(oracledb.CURSOR)
        occurrences_output = cursor.var(oracledb.CURSOR)
        glosas_output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUDITORIA_AUTORIZACOES_PCK.OBTER_AUDITORIA_ANTECIPADA",
            [
                nr_seq_analise,
                int(beneficiary["codBeneficiario"]),
                guides_output,
                items_output,
                occurrences_output,
                glosas_output,
            ],
        )
        guide_cursor = guides_output.getvalue()
        item_cursor = items_output.getvalue()
        occurrence_cursor = occurrences_output.getvalue()
        glosa_cursor = glosas_output.getvalue()
        result_cursors.extend(
            result
            for result in (guide_cursor, item_cursor, occurrence_cursor, glosa_cursor)
            if result
        )

        guide_rows = cursor_rows(guide_cursor)
        item_rows = cursor_rows(item_cursor)
        occurrence_rows = cursor_rows(occurrence_cursor)
        glosa_rows = cursor_rows(glosa_cursor)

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
                "statusLabel": str(row.get("ds_status") or "").strip(),
                "decisionAnalysis": str(row.get("nr_seq_analise_decisao") or "").strip(),
                "decisionUser": str(row.get("ds_usuario_decisao") or "").strip(),
                "decisionFinalized": str(row.get("ie_finalizada") or "N").strip() == "S",
                "isReadOnly": bool(row.get("nr_seq_analise_decisao"))
                and (
                    str(row.get("nr_seq_analise_decisao")) != str(nr_seq_analise)
                    or str(row.get("ie_finalizada") or "N").strip() == "S"
                ),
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
                "releasedBy": str(row.get("ds_usuario_liberacao") or "").strip(),
                "justification": str(row.get("ds_justificativa") or "").strip(),
                "decisionAnalysis": str(row.get("nr_seq_analise_decisao") or "").strip(),
                "decisionUser": str(row.get("ds_usuario_decisao") or "").strip(),
                "decisionFinalized": str(row.get("ie_finalizada") or "N").strip() == "S",
                "status": str(row.get("ie_status") or "").strip(),
                "sourceItemId": str(row.get("nr_seq_item_origem") or ""),
                "sourceItemType": str(row.get("ie_origem_item") or "").strip(),
                "occurrences": [],
                "glosas": [],
            }
            for row in item_rows
        ]
        glosas = [
            {
                "guideSequence": str(row.get("nr_seq_guia") or ""),
                "itemSequence": str(row.get("nr_seq_item") or ""),
                "sourceType": "PROCEDIMENTO"
                if str(row.get("ie_tipo_item") or "").strip() == "P"
                else "MATERIAL",
                "sequence": str(row.get("nr_seq_motivo_tiss") or ""),
                "code": str(row.get("cd_motivo_tiss") or "").strip(),
                "description": str(row.get("ds_motivo_tiss") or "").strip(),
                "decisionAnalysis": str(row.get("nr_seq_analise_decisao") or "").strip(),
                "decisionUser": str(row.get("ds_usuario_decisao") or "").strip(),
                "active": True,
            }
            for row in glosa_rows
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
            }
            for row in occurrence_rows
        ]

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
        glosas_by_item: dict[tuple[str, str, str], list[dict[str, Any]]] = {}
        for glosa in glosas:
            key = (glosa["guideSequence"], glosa["sourceType"], glosa["itemSequence"])
            glosas_by_item.setdefault(key, []).append(glosa)
        for item in items:
            key = (item["guideSequence"], item["sourceType"], item["id"])
            item["glosas"] = glosas_by_item.get(key, [])

        return {"guides": guides, "items": items, "occurrences": occurrences, "glosas": glosas}
    finally:
        for result_cursor in result_cursors:
            result_cursor.close()
        cursor.close()
