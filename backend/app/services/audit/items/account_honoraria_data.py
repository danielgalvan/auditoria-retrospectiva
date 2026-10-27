"""Consulta honorários via package Oracle."""

from typing import Any
import oracledb

from app.database.oracle_cursor import cursor_column_names, cursor_rows


def get_account_honoraria(
    connection: Any, nr_seq_analise: int, nr_id_transacao: int
) -> list[dict[str, Any]]:
    c = connection.cursor()
    out = c.var(oracledb.CURSOR)
    r = None
    participant_cursor = None
    try:
        c.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_HONORARIOS",
            [nr_seq_analise, nr_id_transacao, out],
        )
        r = out.getvalue()
        cols = cursor_column_names(r)
        rows = cursor_rows(r, cols) if cols else r.fetchall()
        items = [
            {
                "id": str(z["nr_seq_honorario"]),
                "accountNumber": str(z["nr_seq_conta"] or ""),
                "guideNumber": str(z["cd_guia"] or "Não informada"),
                "guideLabel": "Honorários",
                "procedureAccountId": str(z["nr_seq_conta_proc"] or ""),
                "accessRouteCode": str(z.get("cd_via_acesso") or "").strip(),
                "accessRoute": str(z.get("ds_via_acesso") or "").strip(),
                "techniqueUsed": str(z.get("ds_tecnica_utilizada") or "").strip(),
                "occurrenceCount": int(z.get("qt_ocorrencias") or 0),
                "procedureCode": str(z.get("cd_procedimento") or ""),
                "procedureDescription": (z.get("ds_procedimento") or "").strip(),
                "professionalName": (z.get("nm_prestador_exec") or "").strip(),
                "participationDegree": (z.get("ds_grau_partic") or "").strip(),
                "participationCode": str(z.get("cd_grau_partic_tiss") or ""),
                "procedureParticipantId": str(z.get("nr_seq_proc_partic") or ""),
                "billedQuantity": z.get("qt_apresentada") or 0,
                "discountedItemQuantity": z.get("qt_resumo_item_glosado") or 0,
                "finalQuantity": z.get("qt_resumo_item_autorizado") or 0,
                "summaryBilledQuantity": z.get("qt_resumo_item_cobrado") or 0,
                "summaryDiscountedQuantity": z.get("qt_resumo_item_glosado") or 0,
                "summaryAuthorizedQuantity": z.get("qt_resumo_item_autorizado") or 0,
                "pendingItemQuantity": max(
                    0,
                    (z.get("qt_apresentada") or 0)
                    - (z.get("qt_resumo_item_glosado") or 0)
                    - (z.get("qt_resumo_item_autorizado") or 0),
                ),
                "isAnalyzed": (
                    (z.get("qt_apresentada") or 0)
                    - (z.get("qt_resumo_item_glosado") or 0)
                    - (z.get("qt_resumo_item_autorizado") or 0)
                    <= 0
                ),
                "currentValue": z.get("vl_apresentado_hi"),
                "auditedValue": z.get("vl_glosa_hi"),
                "finalValue": z.get("vl_liberado_hi"),
            }
            for z in rows
        ]
        r.close()
        r = None

        participant_out = c.var(oracledb.CURSOR)
        c.callproc(
            "INTERFACE_AUDITORIA_CONSULTAS_PCK.OBTER_HONORARIOS_PARTICIPANTES",
            [nr_seq_analise, nr_id_transacao, participant_out],
        )
        participant_cursor = participant_out.getvalue()
        participants_by_procedure: dict[str, list[dict[str, Any]]] = {}
        for participant in cursor_rows(participant_cursor):
            procedure_id = str(participant.get("nr_seq_conta_proc") or "")
            participants_by_procedure.setdefault(procedure_id, []).append(
                {
                    "id": str(participant.get("nr_seq_participante") or ""),
                    "participationOrder": participant.get("nr_seq_grau_partic"),
                    "status": str(participant.get("ie_status") or "").strip().upper(),
                    "name": (participant.get("nm_medico_executor_imp") or "").strip(),
                    "participationDegree": (participant.get("ds_grau_participacao") or "").strip(),
                    "operatorCodeCpf": str(participant.get("cd_operadora_cpf") or "").strip(),
                    "council": str(participant.get("sg_conselho") or "").strip(),
                    "councilNumber": str(participant.get("nr_conselho") or "").strip(),
                    "councilState": str(participant.get("uf_conselho") or "").strip(),
                    "specialty": (participant.get("ds_especialidade") or "").strip(),
                    "specialtyCode": str(participant.get("cd_cbo") or "").strip(),
                    "discountedItemQuantity": participant.get("qt_glosa_ativa") or 0,
                    "hasActiveGlosa": (participant.get("qt_glosas_ativas") or 0) > 0,
                }
            )

        for item in items:
            item["participants"] = list(
                participants_by_procedure.get(item["procedureAccountId"], [])
            )
        return items
    finally:
        try:
            if participant_cursor is not None:
                participant_cursor.close()
            if r is not None:
                r.close()
        finally:
            c.close()
