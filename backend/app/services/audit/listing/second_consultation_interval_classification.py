"""Classificação das guias da Segunda Consulta pelo intervalo de atendimentos."""

import json
from typing import Any

import oracledb

from app.services.audit.listing.second_consultation_rules import (
    minimum_interval_by_analysis,
)


def classify_attendance_intervals(
    connection: Any,
    audits: list[dict[str, Any]],
    operator: str | None = None,
    days: int | None = None,
    minimum: int | None = None,
    maximum: int | None = None,
    include_unselected: bool = False,
) -> list[dict[str, Any]]:
    """Classifica guias no Oracle, que deriva os intervalos diretamente das contas."""
    payload = {
        "auditorias": [
            {
                "analise": audit.get("nrSeqAnalise"),
                "guias": [
                    {
                        "sequencia": guide.get("guideSequence"),
                        "chaveAlternativa": guide.get("fallbackKey"),
                        "numero": guide.get("guideNumber"),
                        "contas": guide.get("accountNumbers", []),
                    }
                    for guide in audit.get("currentGuides", [])
                ],
            }
            for audit in audits
            if audit.get("nrSeqAnalise") is not None
        ]
    }
    cursor = connection.cursor()
    result_cursor = None
    classifications: dict[int, dict[int, tuple[bool, int | None]]] = {}
    summary = {"selected": 0, "unselected": 0, "unidentified": 0}
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_AUD_SEG_CONS_BUSCA_PCK.CLASSIFICAR_GUIAS",
            [
                json.dumps(payload, ensure_ascii=False),
                operator,
                days,
                minimum,
                maximum,
                output,
            ],
        )
        result_cursor = output.getvalue()
        for row in result_cursor.fetchall():
            (
                row_type,
                audit_number,
                guide_ordinal,
                _guide_sequence,
                _fallback_key,
                _guide_number,
                selected,
                interval_days,
                selected_count,
                unselected_count,
                unidentified_count,
            ) = row
            if row_type == "R":
                summary = {
                    "selected": int(selected_count or 0),
                    "unselected": int(unselected_count or 0),
                    "unidentified": int(unidentified_count or 0),
                }
                continue
            classifications.setdefault(int(audit_number), {})[
                int(guide_ordinal) - 1
            ] = (
                selected == "S",
                int(interval_days) if interval_days is not None else None,
            )
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()

    interval_summaries = minimum_interval_by_analysis(
        (audit_number, interval_days)
        for audit_number, guide_results in classifications.items()
        for is_selected, interval_days in guide_results.values()
        if is_selected
    )
    classified = []
    for audit in audits:
        audit_number = audit.get("nrSeqAnalise")
        guide_results = (
            classifications.get(int(audit_number), {})
            if audit_number is not None
            else {}
        )
        selected_guides = []
        unselected_guides = []
        for index, guide in enumerate(audit.get("currentGuides", [])):
            is_selected, interval_days = guide_results.get(index, (False, None))
            if is_selected:
                selected_guides.append(guide)
            else:
                unselected_guides.append(guide)
        if not audit.get("currentGuides"):
            # Legacy result shapes without a guide collection remain visible;
            # production Segunda Consulta searches always include currentGuides.
            classified.append({**audit, "_secondConsultationCounts": summary})
            continue
        if selected_guides or include_unselected:
            classified.append(
                {
                    **audit,
                    "selectedGuides": selected_guides,
                    "unselectedGuides": unselected_guides,
                    "attendanceIntervalDays": (
                        interval_summaries.get(int(audit_number))
                        if audit_number is not None
                        else None
                    ),
                    "_secondConsultationCounts": summary,
                }
            )
    return classified
