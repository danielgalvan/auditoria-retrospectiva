"""Adaptadores Oracle para o cadastro e a aplicação dos critérios gerenciais."""

import json
from typing import Any

import oracledb

from app.database.oracle_cursor import cursor_rows
from app.services.common.oracle_values import iso_date_value, scalar_out
from app.services.audit.listing.audit_list_formatting import (
    format_audit_currency,
    format_audit_date,
)


_PACKAGE = "INTERFACE_CADASTRO_CRITERIO_AUDITORIA_PCK"


def _format_optional_currency(value: Any) -> str:
    return format_audit_currency(value) if value is not None else "—"


def get_audit_criteria(
    connection: Any, establishment: int, include_procedures: bool = True
) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(f"{_PACKAGE}.OBTER_CATALOGO", [establishment, output])
        result_cursor = output.getvalue()
        rows = cursor_rows(result_cursor)
        result = []
        for row in rows:
            criterion = {
                "sequence": int(row["nr_sequencia"]),
                "name": str(row["ds_criterio"] or "").strip(),
                "ruleType": str(row["ie_tipo_regra"] or "").strip(),
                "validFrom": iso_date_value(row["dt_inicio_vigencia"]),
                "validTo": iso_date_value(row["dt_fim_vigencia"]),
                "valueType": str(row["ie_tipo_valor"] or "").strip() or None,
                "operator": str(row["ie_operador"] or "").strip() or None,
                "procedureLogic": (
                    str(row.get("ie_logica_procedimento") or "O").strip().upper()
                    if str(row["ie_tipo_regra"] or "").strip() == "P"
                    else None
                ),
                "minimumValue": float(row["vl_minimo"]) if row["vl_minimo"] is not None else None,
                "maximumValue": float(row["vl_maximo"]) if row["vl_maximo"] is not None else None,
                "active": str(row["ie_situacao"] or "I").strip().upper() == "A",
                "validityStatus": str(row["ie_vigencia"] or "F").strip().upper(),
            }
            criterion["procedures"] = (
                get_audit_criterion_procedures(connection, criterion["sequence"])
                if include_procedures and criterion["ruleType"] == "P"
                else []
            )
            result.append(criterion)
        return result
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def get_available_audit_criteria(connection: Any, establishment: int) -> list[dict[str, Any]]:
    """Retorna somente critérios ativos e vigentes para seleção na busca de auditorias."""
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(f"{_PACKAGE}.OBTER_DISPONIVEIS", [establishment, output])
        result_cursor = output.getvalue()
        return [
            {"sequence": int(sequence), "name": str(name or "").strip()}
            for sequence, name in result_cursor.fetchall()
        ]
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def get_audit_criterion_procedures(connection: Any, sequence: int) -> list[dict[str, str]]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(f"{_PACKAGE}.OBTER_PROCEDIMENTOS", [sequence, output])
        result_cursor = output.getvalue()
        return [
            {
                "origin": str(row[0] or "").strip(),
                "code": str(row[1] or "").strip(),
                "description": str(row[2] or "").strip(),
                "originDescription": str(row[3] or "").strip(),
            }
            for row in result_cursor.fetchall()
        ]
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def search_audit_criterion_procedures(connection: Any, term: str) -> list[dict[str, str]]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(f"{_PACKAGE}.PESQUISAR_PROCEDIMENTOS", [term.strip(), output])
        result_cursor = output.getvalue()
        return [
            {
                "origin": str(row[0] or "").strip(),
                "code": str(row[1] or "").strip(),
                "description": str(row[2] or "").strip(),
                "originDescription": str(row[3] or "").strip(),
            }
            for row in result_cursor.fetchall()
        ]
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def save_audit_criterion(
    connection: Any,
    sequence: int | None,
    establishment: int,
    payload: dict[str, Any],
    username: str,
) -> int:
    cursor = connection.cursor()
    try:
        result = cursor.var(int)
        procedures = [
            {"origin": item["origin"], "code": item["code"]}
            for item in payload.get("procedures", [])
        ]
        cursor.callproc(
            f"{_PACKAGE}.SALVAR",
            [
                sequence,
                establishment,
                payload["name"].strip(),
                payload["rule_type"],
                payload["valid_from"],
                payload.get("valid_to"),
                payload.get("value_type"),
                payload.get("operator"),
                payload.get("minimum_value"),
                payload.get("maximum_value"),
                json.dumps(procedures, ensure_ascii=False) if procedures else None,
                username,
                result,
                (payload.get("procedure_logic") or "O")
                if payload["rule_type"] == "P"
                else None,
            ],
        )
        connection.commit()
        return int(scalar_out(result.getvalue()))
    except oracledb.DatabaseError as error:
        connection.rollback()
        message = str(error)
        if any(f"ORA-{code}" in message for code in ("20401", "20402", "20403", "20404")):
            raise ValueError("Revise os campos do critério e os procedimentos selecionados.") from error
        if "ORA-20405" in message:
            raise LookupError("Critério não encontrado para o estabelecimento.") from error
        raise
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def set_audit_criterion_active(
    connection: Any, sequence: int, establishment: int, active: bool, username: str
) -> None:
    cursor = connection.cursor()
    try:
        cursor.callproc(
            f"{_PACKAGE}.DEFINIR_SITUACAO",
            [sequence, establishment, "A" if active else "I", username],
        )
        connection.commit()
    except oracledb.DatabaseError as error:
        connection.rollback()
        if "ORA-20405" in str(error):
            raise ValueError("Critério não encontrado para o estabelecimento.") from error
        raise
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def get_criterion_finalization_targets(
    connection: Any, sequence: int, establishment: int, transaction_id: int | None
) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            f"{_PACKAGE}.OBTER_ALVOS_FINALIZACAO",
            [sequence, establishment, transaction_id, output],
        )
        result_cursor = output.getvalue()
        return [
            {
                "auditNumber": int(row[0]),
                "groupNumber": int(row[1]),
                "groupName": str(row[2] or "").strip(),
                "groupRole": str(row[3] or "").strip() or None,
                "groupHistorySequence": int(row[4]),
                "startedAt": iso_date_value(row[5]),
                "criterionType": str(row[6] or "").strip() or None if len(row) > 6 else None,
                "valueType": str(row[7] or "").strip() or None if len(row) > 7 else None,
                "criterionValue": float(row[8]) if len(row) > 8 and row[8] is not None else None,
                "matchedProcedure": str(row[9] or "").strip() or None if len(row) > 9 else None,
                "matchedProcedureCount": int(row[10] or 0) if len(row) > 10 else 0,
                "status": str(row[11] or "—").strip() if len(row) > 11 else "—",
                "receivedDate": format_audit_date(row[12]) if len(row) > 12 else "—",
                "startDate": format_audit_date(
                    row[13] if len(row) > 13 and row[13] is not None else row[5]
                ),
                "releaseDate": format_audit_date(row[14]) if len(row) > 14 else "—",
                "analysisDeadline": format_audit_date(row[15]) if len(row) > 15 else "—",
                "presentedValue": _format_optional_currency(row[16]) if len(row) > 16 else "—",
                "calculatedValue": _format_optional_currency(row[17]) if len(row) > 17 else "—",
                "discountedValue": _format_optional_currency(row[18]) if len(row) > 18 else "—",
                "releasedValue": _format_optional_currency(row[19]) if len(row) > 19 else "—",
            }
            for row in result_cursor.fetchall()
        ]
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()
