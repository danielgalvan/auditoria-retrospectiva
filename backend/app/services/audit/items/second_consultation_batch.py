"""Regras de domínio do lote próprio de Segunda Consulta."""

from collections import defaultdict
import logging
from collections.abc import Callable
from typing import Any

from app.services.admin.catalogs.interface_configurations import (
    get_interface_configurations,
)
from app.services.audit.items.second_consultation_cid_access import (
    is_second_consultation_group_auditor,
)
from app.services.audit.items.second_consultation_decisions import (
    save_second_consultation_decision,
)
from app.services.audit.items.second_consultation_item_decisions import (
    apply_second_consultation_item_decision,
)
from app.services.audit.pending_issues.pending_issue_rules import is_audit_finalized
from app.services.audit.workflow.audit_access_logging import get_audit_access_mode
from app.services.audit.workflow.audit_editability import get_audit_editability
from app.services.audit.workflow.audit_editability import get_start_analysis_decision
from app.services.audit.workflow.audit_finalize import finalize_audit


_LOGGER = logging.getLogger(__name__)
_FINALIZED_AUDIT_STATUSES = {
    "T",
    "L",
    "AUDITORIA_TECNICA_FINALIZADA",
    "ETAPA_ANTERIOR_AUDITORIA_TECNICA",
}
_MOTIVE_KEYS = {
    "glosar": "defaultSecondConsultationGlosaMotiveId",
    "liberar": "defaultSecondConsultationReleaseMotiveId",
}
_ALLOWED_READ_ONLY_REASONS = {
    "",
    "USER_NOT_RESPONSIBLE",
    "USER_NOT_IN_RESPONSIBLE_GROUP",
    "ANALYSIS_NOT_STARTED",
}


def guide_identity(guide: dict[str, Any]) -> tuple[str, str] | None:
    sequence = guide.get("guideSequence")
    if sequence is not None:
        return "guide", str(sequence)
    fallback_key = guide.get("fallbackKey")
    if fallback_key:
        return "fallback", str(fallback_key)
    return None


def select_second_consultation_batch_targets(
    audits: list[dict[str, Any]], scope: str
) -> dict[int, list[dict[str, Any]]]:
    """Deduplica guias dentro do conjunto da pesquisa, por análise."""
    if scope not in {"selected", "unselected"}:
        raise ValueError("Conjunto inválido para a decisão em lote.")

    selected_ids = {
        identity
        for audit in audits
        for guide in audit.get("selectedGuides", [])
        if (identity := guide_identity(guide)) is not None
    }
    target_field = "selectedGuides" if scope == "selected" else "unselectedGuides"
    targets: dict[int, list[dict[str, Any]]] = defaultdict(list)
    seen: set[tuple[int, tuple[str, str] | None]] = set()

    for audit in audits:
        audit_number = audit.get("nrSeqAnalise")
        if audit_number is None:
            continue
        audit_number = int(audit_number)
        for guide in audit.get(target_field, []):
            identity = guide_identity(guide)
            if scope == "unselected" and identity is not None and identity in selected_ids:
                continue
            if identity is None:
                targets[audit_number].append(guide)
                continue
            target_key = (audit_number, identity)
            if target_key in seen:
                continue
            seen.add(target_key)
            targets[audit_number].append(guide)
    return dict(targets)


def validate_second_consultation_batch_motive(
    connection: Any, decision: str
) -> None:
    if decision not in _MOTIVE_KEYS:
        raise ValueError("Decisão inválida para a Segunda Consulta.")
    configuration = get_interface_configurations(connection)
    if configuration.get(_MOTIVE_KEYS[decision]):
        return
    action = "glosa" if decision == "glosar" else "liberação"
    raise ValueError(
        f"Não há motivo padrão de {action} configurado para a Segunda Consulta. "
        "Solicite ao gestor o cadastro em Cadastros > Configurações > "
        "Auditoria Segunda Consulta. Nenhum item foi alterado."
    )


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

    status_code = str(editability.get("statusCode") or "").strip().upper()
    if is_audit_finalized(editability) or status_code in _FINALIZED_AUDIT_STATUSES:
        return None, {
            "analysisNumber": audit_number,
            "status": "skipped",
            "reason": "A análise já foi finalizada no Tasy.",
            "processedGuides": 0,
            "processedItems": 0,
        }
    if not status_code:
        return None, {
            "analysisNumber": audit_number,
            "status": "failed",
            "reason": "Auditoria não encontrada no Tasy.",
            "processedGuides": 0,
            "processedItems": 0,
        }
    if str(session.get("profile_role") or "").strip().upper() == "V":
        return None, {
            "analysisNumber": audit_number,
            "status": "failed",
            "reason": "O papel Visualização permite apenas consultar auditorias.",
            "processedGuides": 0,
            "processedItems": 0,
        }
    if get_audit_access_mode(session, audit_number) == "V":
        return None, {
            "analysisNumber": audit_number,
            "status": "failed",
            "reason": "Esta análise está em modo de visualização.",
            "processedGuides": 0,
            "processedItems": 0,
        }

    reason_code = str(editability.get("reasonCode") or "").strip().upper()
    if reason_code not in _ALLOWED_READ_ONLY_REASONS:
        return None, {
            "analysisNumber": audit_number,
            "status": "failed",
            "reason": str(editability.get("message") or "Análise não editável."),
            "processedGuides": 0,
            "processedItems": 0,
        }

    group_sequence = editability.get("responsibleGroup")
    if not group_sequence:
        return None, {
            "analysisNumber": audit_number,
            "status": "failed",
            "reason": "Não foi possível identificar o grupo atual da análise.",
            "processedGuides": 0,
            "processedItems": 0,
        }
    try:
        is_active_group_auditor = is_second_consultation_group_auditor(
            connection,
            audit_number,
            group_sequence,
            session.get("username"),
        )
    except Exception as error:
        return None, {
            "analysisNumber": audit_number,
            "status": "failed",
            "reason": str(error).strip()
            or "Não foi possível validar o acesso ao grupo.",
            "processedGuides": 0,
            "processedItems": 0,
        }
    if not is_active_group_auditor:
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
    return int(group_sequence), None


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
    audit_number: int,
    guides: list[dict[str, Any]],
    decision: str,
    session: dict[str, Any],
    progress_callback: Callable[[int, int, int, list[dict[str, Any]]], None]
    | None = None,
) -> dict[str, Any]:
    """Processa sequencialmente as guias de uma única análise."""
    group_sequence, access_result = _analysis_access_result(
        connection, audit_number, session
    )
    if access_result:
        return access_result

    guide_failures: list[dict[str, Any]] = []
    attempted_guides = 0
    processed_guides = 0
    processed_items = 0

    def report_progress() -> None:
        if progress_callback is None:
            return
        try:
            progress_callback(
                attempted_guides,
                processed_guides,
                processed_items,
                list(guide_failures),
            )
        except Exception:
            _LOGGER.exception(
                "Não foi possível atualizar o progresso da análise %s.",
                audit_number,
            )

    for guide in guides:
        attempted_guides += 1
        guide_sequence = guide.get("guideSequence")
        if guide_sequence is None:
            guide_failures.append(
                {
                    "guideNumber": guide.get("guideNumber") or "—",
                    "reason": "A guia não possui sequência Tasy para aplicar a decisão.",
                }
            )
            report_progress()
            continue
        try:
            item_count = apply_second_consultation_item_decision(
                connection,
                audit_number,
                int(guide_sequence),
                decision,
                "",
                session["username"],
                session,
                int(group_sequence),
                int(session.get("establishment", 1)),
            )
            save_second_consultation_decision(
                connection,
                audit_number,
                int(guide_sequence),
                decision,
                "",
                session["username"],
            )
            processed_guides += 1
            processed_items += item_count
        except Exception as error:
            connection.rollback()
            guide_failures.append(
                {
                    "guideNumber": guide.get("guideNumber") or str(guide_sequence),
                    "reason": str(error).strip() or "Falha ao processar a guia.",
                }
            )
        report_progress()

    if guide_failures:
        return {
            "analysisNumber": audit_number,
            "status": "failed",
            "reason": "Uma ou mais guias não puderam ser processadas; o grupo não foi finalizado.",
            "attemptedGuides": attempted_guides,
            "processedGuides": processed_guides,
            "processedItems": processed_items,
            "failures": guide_failures,
        }

    try:
        finalize_audit(
            connection,
            audit_number,
            int(group_sequence),
            session["username"],
            int(session.get("establishment", 1)),
            check_tasy_consistency=False,
        )
        return {
            "analysisNumber": audit_number,
            "status": "succeeded",
            "attemptedGuides": attempted_guides,
            "processedGuides": processed_guides,
            "processedItems": processed_items,
        }
    except Exception as error:
        connection.rollback()
        return {
            "analysisNumber": audit_number,
            "status": "failed",
            "reason": (
                "A decisão foi aplicada aos itens, mas o grupo não foi finalizado: "
                f"{str(error).strip() or 'falha ao finalizar no Tasy.'}"
            ),
            "attemptedGuides": attempted_guides,
            "processedGuides": processed_guides,
            "processedItems": processed_items,
        }
