"""Regras de domínio do lote próprio de Segunda Consulta."""

import json
from typing import Any

import oracledb

from app.services.audit.items.audit_group_access import (
    get_second_consultation_edit_code,
)
from app.services.audit.items.billing_item_transactions import (
    get_saved_billing_transaction,
)
from app.services.audit.workflow.audit_access_logging import get_audit_access_mode
from app.services.audit.workflow.audit_editability import get_audit_editability
from app.services.audit.workflow.audit_editability import get_start_analysis_decision


def select_second_consultation_batch_targets(
    connection: Any, audits: list[dict[str, Any]], scope: str
) -> dict[int, list[dict[str, Any]]]:
    """Delegates deduplicação e exclusão de alvos ao Oracle."""
    guides_by_scope = {
        "selected": "selectedGuides",
        "unselected": "unselectedGuides",
    }
    payload = {
        "analises": [
            {
                "numero": int(audit["nrSeqAnalise"]),
                "selecionadas": [
                    {
                        "sequencia": guide.get("guideSequence"),
                        "chaveAlternativa": guide.get("fallbackKey"),
                    }
                    for guide in audit.get("selectedGuides", [])
                ],
                "naoSelecionadas": [
                    {
                        "sequencia": guide.get("guideSequence"),
                        "chaveAlternativa": guide.get("fallbackKey"),
                    }
                    for guide in audit.get("unselectedGuides", [])
                ],
            }
            for audit in audits
            if audit.get("nrSeqAnalise") is not None
        ]
    }
    if scope not in guides_by_scope:
        raise ValueError("Conjunto inválido para a decisão em lote.")

    targets: dict[int, list[dict[str, Any]]] = {}
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUD_SEG_CONS_LOTE_PCK.SELECIONAR_GUIAS",
            [json.dumps(payload, ensure_ascii=False), scope, output],
        )
        result_cursor = output.getvalue()
        audit_map = {
            int(audit["nrSeqAnalise"]): audit
            for audit in audits
            if audit.get("nrSeqAnalise") is not None
        }
        for audit_number, ordinal, _sequence, _fallback in result_cursor.fetchall():
            original = audit_map.get(int(audit_number))
            if original is None:
                continue
            guide_list = original.get(guides_by_scope[scope], [])
            index = int(ordinal) - 1
            if 0 <= index < len(guide_list):
                targets.setdefault(int(audit_number), []).append(guide_list[index])
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()
    return dict(targets)


def validate_second_consultation_batch_motive(
    connection: Any, decision: str, establishment: int
) -> None:
    with connection.cursor() as cursor:
        try:
            cursor.callfunc(
                "INTERFACE_AUD_SEG_CONS_MOT_PCK.OBTER_MOTIVO",
                oracledb.NUMBER,
                [decision, establishment],
            )
        except oracledb.DatabaseError as error:
            detail = error.args[0]
            if detail.code in {20026, 20029}:
                message = detail.message.splitlines()[0].split(": ", 1)[-1]
                raise ValueError(message) from error
            raise


def _analysis_access_result(
    connection: Any,
    audit_number: int,
    session: dict[str, Any],
) -> tuple[int | None, dict[str, Any] | None]:
    """Revalida no Tasy grupo atual, status e vínculo ativo do auditor."""
    try:
        editability = get_audit_editability(
            connection,
            audit_number,
            session.get("username"),
            get_start_analysis_decision(session, audit_number),
        )
    except Exception as error:
        return None, {
            "analysisNumber": audit_number,
            "status": "failed",
            "reason": str(error).strip()
            or "Não foi possível consultar o grupo atual no Tasy.",
            "processedGuides": 0,
            "processedItems": 0,
        }

    try:
        access_code = get_second_consultation_edit_code(
            connection,
            audit_number,
            editability.get("responsibleGroup"),
            session.get("username"),
            session.get("profile_role"),
            get_audit_access_mode(session, audit_number),
            editability.get("statusCode"),
            editability.get("isFinalized"),
            editability.get("reasonCode"),
        )
    except Exception as error:
        return None, {
            "analysisNumber": audit_number,
            "status": "failed",
            "reason": str(error).strip()
            or "Não foi possível validar o acesso à análise no Oracle.",
            "processedGuides": 0,
            "processedItems": 0,
        }

    if access_code == "FINALIZED":
        return None, {
            "analysisNumber": audit_number,
            "status": "skipped",
            "reason": "A análise já foi finalizada no Tasy.",
            "processedGuides": 0,
            "processedItems": 0,
        }
    if access_code == "NOT_FOUND":
        return None, {
            "analysisNumber": audit_number,
            "status": "failed",
            "reason": "Auditoria não encontrada no Tasy.",
            "processedGuides": 0,
            "processedItems": 0,
        }
    if access_code == "VIEW_ROLE":
        return None, {
            "analysisNumber": audit_number,
            "status": "failed",
            "reason": "O papel Visualização permite apenas consultar auditorias.",
            "processedGuides": 0,
            "processedItems": 0,
        }
    if access_code == "VIEW_MODE":
        return None, {
            "analysisNumber": audit_number,
            "status": "failed",
            "reason": "Esta análise está em modo de visualização.",
            "processedGuides": 0,
            "processedItems": 0,
        }

    if access_code == "READ_ONLY":
        return None, {
            "analysisNumber": audit_number,
            "status": "failed",
            "reason": str(editability.get("message") or "Análise não editável."),
            "processedGuides": 0,
            "processedItems": 0,
        }

    if access_code == "GROUP_NOT_FOUND":
        return None, {
            "analysisNumber": audit_number,
            "status": "failed",
            "reason": "Não foi possível identificar o grupo atual da análise.",
            "processedGuides": 0,
            "processedItems": 0,
        }
    if access_code == "NO_GROUP_ACCESS":
        return None, {
            "analysisNumber": audit_number,
            "status": "failed",
            "reason": (
                "Somente auditores ativos do grupo de 2ª Consulta podem "
                "registrar decisões."
            ),
            "processedGuides": 0,
            "processedItems": 0,
        }
    return int(editability["responsibleGroup"]), None


def preflight_second_consultation_batch(
    connection: Any,
    *,
    targets: dict[int, list[dict[str, Any]]],
    session: dict[str, Any],
) -> tuple[list[tuple[int, int, list[dict[str, Any]]]], list[dict[str, Any]]]:
    """Conta análises realmente pendentes antes de aceitar o lote."""
    eligible: list[tuple[int, int, list[dict[str, Any]]]] = []
    results: list[dict[str, Any]] = []
    for audit_number, guides in targets.items():
        group_sequence, result = _analysis_access_result(
            connection, audit_number, session
        )
        if result:
            results.append(result)
        elif group_sequence:
            eligible.append((audit_number, group_sequence, guides))
    return eligible, results


def execute_second_consultation_analysis(
    connection: Any,
    *,
    batch_id: str,
    audit_number: int,
    guides: list[dict[str, Any]],
    decision: str,
    session: dict[str, Any],
) -> dict[str, Any]:
    """Adapta a execução Oracle de uma análise do lote de Segunda Consulta."""
    group_sequence, access_result = _analysis_access_result(
        connection, audit_number, session
    )
    if access_result:
        return access_result

    cursor = connection.cursor()
    try:
        guides_payload = cursor.var(oracledb.DB_TYPE_CLOB)
        guides_payload.setvalue(
            0,
            json.dumps(
                [
                    {
                        "guideSequence": guide.get("guideSequence"),
                        "guideNumber": guide.get("guideNumber"),
                    }
                    for guide in guides
                ],
                ensure_ascii=False,
            ),
        )
        transaction_id = cursor.var(oracledb.NUMBER)
        transaction_id.setvalue(
            0,
            get_saved_billing_transaction(session, audit_number) or 0,
        )
        status = cursor.var(str, size=20)
        message = cursor.var(str, size=4000)
        attempted_guides = cursor.var(oracledb.NUMBER)
        processed_guides = cursor.var(oracledb.NUMBER)
        processed_items = cursor.var(oracledb.NUMBER)
        failures = cursor.var(oracledb.DB_TYPE_CLOB)
        cursor.callproc(
            "INTERFACE_AUD_SEG_CONS_LOTE_PCK.EXECUTAR_ANALISE",
            [
                batch_id,
                audit_number,
                int(group_sequence),
                int(session.get("establishment", 1)),
                session["username"],
                decision,
                guides_payload,
                transaction_id,
                status,
                message,
                attempted_guides,
                processed_guides,
                processed_items,
                failures,
            ],
        )
        serialized_failures = failures.getvalue()
        if hasattr(serialized_failures, "read"):
            serialized_failures = serialized_failures.read()
        try:
            parsed_failures = json.loads(serialized_failures or "[]")
        except (TypeError, ValueError):
            parsed_failures = []
        normalized_status = str(status.getvalue() or "FAILED").strip().upper()
        result: dict[str, Any] = {
            "analysisNumber": audit_number,
            "status": "succeeded" if normalized_status == "SUCCEEDED" else "failed",
            "attemptedGuides": int(attempted_guides.getvalue() or 0),
            "processedGuides": int(processed_guides.getvalue() or 0),
            "processedItems": int(processed_items.getvalue() or 0),
        }
        if parsed_failures:
            result["failures"] = parsed_failures
        if message.getvalue():
            result["reason"] = str(message.getvalue()).strip()
        return result
    finally:
        cursor.close()
