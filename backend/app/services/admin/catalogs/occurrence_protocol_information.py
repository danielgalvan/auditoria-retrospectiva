"""Consulta e grava as informações exibidas na consulta dos protocolos."""

from datetime import date, datetime
from typing import Any

import oracledb


def get_occurrence_protocol_information(
    connection: Any, occurrence_sequence: int
) -> dict[str, Any] | None:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_OCORRENCIA_PCK.OBTER_INFO_PROTOCOLO",
            [occurrence_sequence, output],
        )
        result_cursor = output.getvalue()
        row = result_cursor.fetchone()
        return _map_information(row) if row else None
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def get_occurrence_protocol_information_index(
    connection: Any,
) -> dict[int, dict[str, Any]]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_OCORRENCIA_PCK.OBTER_INFO_PROTOCOLO",
            [None, output],
        )
        result_cursor = output.getvalue()
        return {
            information["sequence"]: information
            for information in map(_map_information, result_cursor.fetchall())
        }
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def save_occurrence_protocol_information(
    connection: Any,
    occurrence_sequence: int,
    payload: dict[str, Any],
    username: str,
) -> None:
    cursor = connection.cursor()
    fields = (
        ("technicalDescription", "showTechnicalDescription"),
        ("indications", "showIndications"),
        ("releaseCriteria", "showReleaseCriteria"),
        ("remunerationCriteria", "showRemunerationCriteria"),
        ("exchangeRemunerationCriteria", "showExchangeRemunerationCriteria"),
        ("references", "showReferences"),
    )
    clob_values = []
    try:
        for value_key, _ in fields:
            clob = cursor.var(oracledb.DB_TYPE_CLOB)
            value = payload.get(value_key)
            clob.setvalue(0, value if value else None)
            clob_values.append(clob)

        parameters: list[Any] = [occurrence_sequence]
        for clob, (_, visible_key) in zip(clob_values, fields, strict=True):
            parameters.extend([clob, "S" if payload[visible_key] else "N"])
        parameters.append(username)

        cursor.callproc(
            "INTERFACE_CADASTRO_OCORRENCIA_PCK.SALVAR_INFO_PROTOCOLO",
            parameters,
        )
        connection.commit()
    except oracledb.DatabaseError as error:
        connection.rollback()
        message = str(error)
        if "ORA-20312" in message:
            raise LookupError(
                "A ocorrência ativa não foi encontrada no Tasy."
            ) from error
        if "ORA-20311" in message:
            raise ValueError(
                "Os dados das informações do protocolo são inválidos."
            ) from error
        raise
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def _map_information(row: tuple[Any, ...]) -> dict[str, Any]:
    return {
        "sequence": int(row[0]),
        "createdAt": _format_datetime(row[1]),
        "createdBy": str(row[2] or "").strip(),
        "reviewedAt": _format_datetime(row[3]),
        "reviewedBy": str(row[4] or "").strip(),
        "technicalDescription": _read_clob(row[5]),
        "showTechnicalDescription": _is_visible(row[6]),
        "indications": _read_clob(row[7]),
        "showIndications": _is_visible(row[8]),
        "releaseCriteria": _read_clob(row[9]),
        "showReleaseCriteria": _is_visible(row[10]),
        "remunerationCriteria": _read_clob(row[11]),
        "showRemunerationCriteria": _is_visible(row[12]),
        "exchangeRemunerationCriteria": _read_clob(row[13]),
        "showExchangeRemunerationCriteria": _is_visible(row[14]),
        "references": _read_clob(row[15]),
        "showReferences": _is_visible(row[16]),
    }


def _read_clob(value: Any) -> str:
    if value is None:
        return ""
    if hasattr(value, "read"):
        value = value.read()
    return str(value or "")


def _is_visible(value: Any) -> bool:
    return str(value or "").strip().upper() == "S"


def _format_datetime(value: Any) -> str | None:
    return value.isoformat() if isinstance(value, (date, datetime)) else None
