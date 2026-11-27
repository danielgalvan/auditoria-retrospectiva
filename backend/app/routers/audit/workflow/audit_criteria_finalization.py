"""Prévia e execução da finalização gerencial por critério."""

import logging

from fastapi import APIRouter, Depends, HTTPException, Path, Query
from pydantic import BaseModel, Field, field_validator

from app.security.auditor_roles import has_management_role
from app.security.session import require_authenticated_connection
from app.services.audit.workflow.audit_criteria_finalization import (
    finalize_group_as_manager,
)
from app.services.admin.catalogs.audit_criteria_data import get_criterion_finalization_targets
from app.services.auth.session.user_connection import managed_user_connection
from app.services.observability.audit_event_logging import record_audit_event

router = APIRouter(prefix="/audits", tags=["Auditorias"])
_LOGGER = logging.getLogger(__name__)


class CriterionFinalizationSelection(BaseModel):
    audit_numbers: list[int] = Field(min_length=1)

    @field_validator("audit_numbers")
    @classmethod
    def validate_audit_numbers(cls, audit_numbers: list[int]) -> list[int]:
        if any(audit_number <= 0 for audit_number in audit_numbers):
            raise ValueError("Selecione números de auditoria válidos.")
        return audit_numbers


def _require_manager(session: dict) -> None:
    if not has_management_role(session):
        raise HTTPException(status_code=403, detail="Somente usuários com papel Gestão podem finalizar por critério.")


def _get_targets(db_connection, criterion_sequence: int, establishment: int) -> list[dict]:
    return get_criterion_finalization_targets(
        db_connection,
        criterion_sequence,
        establishment,
        None,
    )


def _group_targets(targets: list[dict]) -> list[dict]:
    grouped: dict[int, dict] = {}
    for target in targets:
        audit_number = target["auditNumber"]
        audit = grouped.setdefault(
            audit_number,
            {
                "auditNumber": audit_number,
                "criterionType": target["criterionType"],
                "valueType": target["valueType"],
                "criterionValue": target["criterionValue"],
                "matchedProcedure": target["matchedProcedure"],
                "matchedProcedureCount": target["matchedProcedureCount"],
                "status": target["status"],
                "receivedDate": target["receivedDate"],
                "startDate": target["startDate"],
                "releaseDate": target["releaseDate"],
                "analysisDeadline": target["analysisDeadline"],
                "presentedValue": target["presentedValue"],
                "calculatedValue": target["calculatedValue"],
                "discountedValue": target["discountedValue"],
                "releasedValue": target["releasedValue"],
                "groups": [],
            },
        )
        audit["groups"].append(
            {
                "groupNumber": target["groupNumber"],
                "groupName": target["groupName"],
                "role": target["groupRole"],
            }
        )
    return list(grouped.values())


@router.get("/criteria-finalization/{criterion_sequence}/preview")
def preview_criterion_finalization(
    criterion_sequence: int = Path(..., gt=0),
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    _require_manager(session)
    with managed_user_connection(connection, session) as db_connection:
        try:
            targets = _get_targets(
                db_connection,
                criterion_sequence,
                int(session.get("establishment", 1)),
            )
        except Exception as error:
            if "ORA-20407" in str(error):
                raise HTTPException(status_code=409, detail="O critério está inativo ou fora da vigência.") from error
            _LOGGER.exception("Falha ao consultar o critério %s para finalização", criterion_sequence)
            raise HTTPException(status_code=502, detail="Não foi possível consultar as análises do critério.") from error
    audits = _group_targets(targets)
    return {
        "criterionSequence": criterion_sequence,
        "auditCount": len(audits),
        "groupCount": len(targets),
        "audits": audits,
    }


@router.post("/criteria-finalization/{criterion_sequence}")
def execute_criterion_finalization(
    criterion_sequence: int = Path(..., gt=0),
    selection: CriterionFinalizationSelection = ...,
    connection: str = Query(...),
    session: dict = Depends(require_authenticated_connection),
):
    _require_manager(session)
    username = str(session.get("username") or "").strip()
    establishment = int(session.get("establishment", 1))
    with managed_user_connection(connection, session) as db_connection:
        try:
            targets = _get_targets(db_connection, criterion_sequence, establishment)
        except Exception as error:
            if "ORA-20407" in str(error):
                raise HTTPException(status_code=409, detail="O critério está inativo ou fora da vigência.") from error
            _LOGGER.exception("Falha ao preparar a finalização pelo critério %s", criterion_sequence)
            raise HTTPException(status_code=502, detail="Não foi possível preparar a finalização.") from error

        requested_audits = set(selection.audit_numbers)
        available_audits = {target["auditNumber"] for target in targets}
        if not requested_audits.issubset(available_audits):
            raise HTTPException(
                status_code=409,
                detail="A lista de análises elegíveis mudou. Consulte novamente antes de confirmar.",
            )
        targets = [target for target in targets if target["auditNumber"] in requested_audits]

        results = []
        for target in targets:
            try:
                message = finalize_group_as_manager(
                    db_connection,
                    target["auditNumber"],
                    target["groupNumber"],
                    username,
                    establishment,
                )
                results.append({**target, "success": True, "message": message})
                try:
                    record_audit_event(
                        connection,
                        session,
                        category="CHANGE",
                        action="audit_group_finalized_by_criterion",
                        outcome="SUCCEEDED",
                        source="BACKEND",
                        resource_type="AUDIT_GROUP",
                        resource_id=target["groupNumber"],
                        http_method="POST",
                        endpoint="/audits/criteria-finalization/{criterion_sequence}",
                        http_status=200,
                        details={
                            "analysis": target["auditNumber"],
                            "criterion": criterion_sequence,
                        },
                    )
                except Exception:
                    _LOGGER.exception("Não foi possível registrar o evento da finalização em lote")
            except Exception:
                _LOGGER.exception(
                    "Falha ao finalizar análise %s no grupo %s pelo critério %s",
                    target["auditNumber"],
                    target["groupNumber"],
                    criterion_sequence,
                )
                results.append(
                    {
                        **target,
                        "success": False,
                        "message": "Não foi possível finalizar este grupo.",
                    }
                )

    successes = sum(1 for result in results if result["success"])
    return {
        "criterionSequence": criterion_sequence,
        "groupCount": len(results),
        "successCount": successes,
        "failureCount": len(results) - successes,
        "results": results,
    }
