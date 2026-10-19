"""Leitura e gravação dos filtros pessoais das telas de Cadastros."""

import json
from typing import Any

import oracledb

from app.services.common.oracle_values import scalar_out

FILTER_CONTEXT_CODES = {
    "classifications": "C",
    "groups": "G",
    "profiles": "P",
    "discount_reasons": "N",
    "tiss_glosa_reasons": "T",
    "release_reasons": "S",
    "interchange_doctors": "E",
    "interchange_nurse_physician": "V",
    "user_auditors": "U",
    "occurrences": "O",
}
MAX_CLASSIFICATION_SEQUENCE = 9_999_999_999


def get_catalog_filter_preference(
    connection: Any,
    session: dict[str, Any],
    context: str,
    classification_sequence: int | None = None,
) -> dict[str, Any]:
    """Carrega os filtros do usuário autenticado para um contexto permitido."""
    username = _session_username(session)
    normalized_context, context_code, classification = _normalize_context(
        context, classification_sequence
    )

    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_PREFERENCIA_FILTRO_CADASTRO_PCK.OBTER",
            [username, context_code, classification, output],
        )
        result_cursor = output.getvalue()
        row = result_cursor.fetchone()
        if row is None:
            return _empty_result(normalized_context, classification)

        return {
            "context": normalized_context,
            "classificationSequence": classification or None,
            "found": True,
            "preferenceSequence": row[0],
            "filters": _parse_filters(row[4]),
            "updatedAt": row[6],
        }
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def save_catalog_filter_preference(
    connection: Any,
    session: dict[str, Any],
    context: str,
    filters: dict[str, Any],
    classification_sequence: int | None = None,
) -> dict[str, Any]:
    """Salva os filtros no contexto da tela, sempre para o usuário da sessão."""
    username = _session_username(session)
    normalized_context, context_code, classification = _normalize_context(
        context, classification_sequence
    )
    serialized_filters = _serialize_filters(filters)

    cursor = connection.cursor()
    try:
        filters_input = cursor.var(oracledb.DB_TYPE_CLOB)
        filters_input.setvalue(0, serialized_filters)
        sequence_output = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_PREFERENCIA_FILTRO_CADASTRO_PCK.SALVAR",
            [username, context_code, classification, filters_input, sequence_output],
        )
        connection.commit()
        sequence = scalar_out(sequence_output.getvalue())
        return {
            "saved": True,
            "context": normalized_context,
            "classificationSequence": classification or None,
            "preferenceSequence": int(sequence) if sequence is not None else None,
            "filters": filters,
        }
    except oracledb.DatabaseError as error:
        connection.rollback()
        _raise_package_error(error)
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def _session_username(session: dict[str, Any]) -> str:
    username = str(session.get("username") or "").strip().upper()
    if not username:
        raise LookupError("Não foi possível identificar o usuário da sessão.")
    if len(username.encode("utf-8")) > 100:
        raise ValueError("O usuário da sessão excede o tamanho permitido.")
    return username


def _normalize_context(
    context: str, classification_sequence: int | None
) -> tuple[str, str, int]:
    normalized_context = str(context).strip().lower()
    context_code = FILTER_CONTEXT_CODES.get(normalized_context)
    if context_code is None:
        raise ValueError(
            "Contexto inválido. Use classifications, groups, profiles, discount_reasons, "
            "tiss_glosa_reasons, release_reasons, interchange_doctors ou "
            "interchange_nurse_physician, user_auditors ou occurrences."
        )

    if normalized_context == "groups":
        if (
            isinstance(classification_sequence, bool)
            or not isinstance(classification_sequence, int)
            or classification_sequence <= 0
            or classification_sequence > MAX_CLASSIFICATION_SEQUENCE
        ):
            raise ValueError(
                "Informe uma classificação válida para carregar os filtros de grupos."
            )
        classification = classification_sequence
    else:
        if classification_sequence not in (None, 0):
            raise ValueError(
                "Não informe classificação para este contexto de filtros."
            )
        classification = 0

    return normalized_context, context_code, classification


def _serialize_filters(filters: dict[str, Any]) -> str:
    if not isinstance(filters, dict):
        raise ValueError("Os filtros devem ser enviados como um objeto JSON.")
    try:
        return json.dumps(
            filters,
            ensure_ascii=False,
            separators=(",", ":"),
            allow_nan=False,
        )
    except (TypeError, ValueError) as error:
        raise ValueError(
            "Os filtros devem conter somente valores JSON válidos."
        ) from error


def _parse_filters(raw_filters: Any) -> dict[str, Any]:
    if hasattr(raw_filters, "read"):
        raw_filters = raw_filters.read()
    if isinstance(raw_filters, bytes):
        raw_filters = raw_filters.decode("utf-8")
    try:
        parsed = (
            raw_filters
            if isinstance(raw_filters, dict)
            else json.loads(raw_filters)
        )
    except (TypeError, ValueError) as error:
        raise RuntimeError("Os filtros armazenados não são um JSON válido.") from error
    if not isinstance(parsed, dict):
        raise RuntimeError("Os filtros armazenados não são um objeto JSON.")
    return parsed


def _empty_result(context: str, classification: int) -> dict[str, Any]:
    return {
        "context": context,
        "classificationSequence": classification or None,
        "found": False,
        "preferenceSequence": None,
        "filters": None,
        "updatedAt": None,
    }


def _raise_package_error(error: oracledb.DatabaseError) -> None:
    message = str(error)
    invalid_input_errors = ("-20111", "-20112", "-20113", "-20114")
    if any(code in message for code in invalid_input_errors):
        raise ValueError(
            "O usuário, contexto, classificação ou JSON informado é inválido."
        ) from error
    if "-20115" in message:
        raise RuntimeError("Não foi possível salvar os filtros no contexto informado.") from error
    raise error
