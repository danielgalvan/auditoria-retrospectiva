"""Consulta e configura motivos TISS para uso nas glosas da interface."""

import json
from datetime import date, datetime
from typing import Any

import oracledb


def get_tiss_glosa_reason_catalog(connection: Any) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_MOTIVO_GLOSA_TISS_PCK.OBTER_CATALOGO",
            [output],
        )
        result_cursor = output.getvalue()
        return [_map_catalog_row(row) for row in result_cursor.fetchall()]
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def set_tiss_glosa_reasons_enabled(
    connection: Any,
    reason_sequences: list[int],
    enabled: bool,
    username: str,
) -> int:
    return _save_tiss_glosa_reasons_configuration(
        connection,
        reason_sequences,
        "INTERFACE_CADASTRO_MOTIVO_GLOSA_TISS_PCK.SALVAR_HABILITACAO",
        ["S" if enabled else "N", username],
    )


def set_tiss_glosa_reasons_opinion_required(
    connection: Any,
    reason_sequences: list[int],
    requires_opinion: bool,
    username: str,
) -> int:
    return _save_tiss_glosa_reasons_configuration(
        connection,
        reason_sequences,
        "INTERFACE_CADASTRO_MOTIVO_GLOSA_TISS_PCK.SALVAR_CONFIGURACAO",
        [None, _oracle_flag(requires_opinion), username],
        "configuração",
    )


def set_tiss_glosa_reasons_configuration(
    connection: Any,
    reason_sequences: list[int],
    enabled: bool | None,
    requires_opinion: bool | None,
    username: str,
) -> int:
    return _save_tiss_glosa_reasons_configuration(
        connection,
        reason_sequences,
        "INTERFACE_CADASTRO_MOTIVO_GLOSA_TISS_PCK.SALVAR_CONFIGURACAO",
        [
            _oracle_flag(enabled),
            _oracle_flag(requires_opinion),
            username,
        ],
        "configuração",
    )


def _oracle_flag(value: bool | None) -> str | None:
    if value is None:
        return None
    return "S" if value else "N"


def _save_tiss_glosa_reasons_configuration(
    connection: Any,
    reason_sequences: list[int],
    procedure: str,
    settings: list[Any],
    setting_name: str = "habilitação",
) -> int:
    cursor = connection.cursor()
    try:
        sequences_json = cursor.var(oracledb.DB_TYPE_CLOB)
        sequences_json.setvalue(0, json.dumps(reason_sequences, separators=(",", ":")))
        updated_count = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            procedure,
            [sequences_json, *settings, updated_count],
        )
        connection.commit()
        return int(updated_count.getvalue() or 0)
    except oracledb.DatabaseError as error:
        connection.rollback()
        _raise_catalog_error(error, setting_name)
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def _map_catalog_row(row: tuple[Any, ...]) -> dict[str, Any]:
    has_opinion_setting = len(row) >= 7
    mapped = {
        "sequence": int(row[0]),
        "code": str(row[1] or "").strip(),
        "description": str(row[2] or "").strip(),
        "enabled": row[3] == "S",
        "updatedBy": str(row[5 if has_opinion_setting else 4] or "").strip() or None,
        "updatedAt": _iso_date(row[6 if has_opinion_setting else 5]),
    }
    if has_opinion_setting:
        mapped["requiresOpinion"] = row[4] == "S"
    return mapped


def _iso_date(value: Any) -> str | None:
    if value is None:
        return None
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    return str(value)


def _raise_catalog_error(
    error: oracledb.DatabaseError,
    setting_name: str = "habilitação",
) -> None:
    message = str(error)
    if "ORA-20213" in message:
        raise LookupError(
            "Um ou mais motivos não estão disponíveis na versão TISS atual."
        ) from error
    if "ORA-20211" in message or "ORA-20212" in message:
        raise ValueError(f"Os dados de {setting_name} dos motivos são inválidos.") from error
    raise error
