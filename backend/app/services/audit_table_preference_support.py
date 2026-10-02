"""Validação de escopos e conversão de preferências persistidas no Oracle."""

import json
from typing import Any

import oracledb

PREFERENCE_TYPE_CODES = {"layout": "L", "multi_sort": "O"}
PREFERENCE_CONTEXT_CODES = {"audit_list": "A", "billing_items": "B"}
PREFERENCE_SOURCE_CODES = {"user": "U", "profile": "P", "area": "A"}
PREFERENCE_SOURCE_ORDER = ("user", "profile", "area")
PREFERENCE_SOURCES = (*PREFERENCE_SOURCE_ORDER, "system")
AREA_ROLES = {"G", "E", "M"}


class PreferenceNotFoundError(LookupError):
    """Indica que não existe configuração no tipo e escopo solicitados."""


def _preference_type_code(preference_type: str) -> str:
    normalized_type = str(preference_type).strip().lower()
    preference_code = PREFERENCE_TYPE_CODES.get(normalized_type)
    if preference_code is None:
        raise ValueError("Tipo de preferência inválido. Use 'layout' ou 'multi_sort'.")
    return preference_code


def _preference_context_code(context: str, preference_type: str) -> str:
    context_code = PREFERENCE_CONTEXT_CODES.get(context)
    if context_code is None:
        raise ValueError("Contexto inválido. Use audit_list ou billing_items.")
    normalized_type = str(preference_type or "").strip().lower()
    if context == "billing_items" and normalized_type != "layout":
        raise ValueError("Itens faturados aceitam somente preferência do tipo layout.")
    return context_code


def _normalized_context(context: str) -> str:
    return str(context or "").strip().lower()


def _session_scopes(session: dict[str, Any]) -> dict[str, str | None]:
    username = session.get("username")
    profile_code = session.get("profile_code")
    profile_role = session.get("profile_role")

    normalized_user = str(username).strip().upper() if username is not None else ""
    normalized_role = str(profile_role).strip().upper() if profile_role is not None else ""

    try:
        normalized_profile = str(int(profile_code)) if profile_code is not None else None
    except (TypeError, ValueError):
        normalized_profile = None

    return {
        "user": normalized_user or None,
        "profile": normalized_profile,
        "area": normalized_role if normalized_role in AREA_ROLES else None,
    }


def _get_preference(
    connection: Any,
    preference_code: str,
    scope_code: str,
    scope_key: str,
    context_code: str = "A",
) -> dict[str, Any] | None:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_PREFERENCIA_AUDITORIA_PCK.OBTER",
            [preference_code, scope_code, scope_key, output, context_code],
        )
        result_cursor = output.getvalue()
        row = result_cursor.fetchone()
        if row is None:
            return None

        raw_preference = row[4]
        if hasattr(raw_preference, "read"):
            raw_preference = raw_preference.read()
        if isinstance(raw_preference, bytes):
            raw_preference = raw_preference.decode("utf-8")
        parsed_preference = (
            raw_preference if isinstance(raw_preference, dict) else json.loads(raw_preference)
        )
        if not isinstance(parsed_preference, dict):
            raise ValueError("A preferência armazenada não é um objeto JSON.")

        return {
            "preference": parsed_preference,
            "createdBy": row[5],
            "updatedBy": row[6],
            "createdAt": row[7],
            "updatedAt": row[8],
        }
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def _preference_result(
    source: str, scope_key: str, preference: dict[str, Any]
) -> dict[str, Any]:
    return {
        "source": source,
        "scopeKey": scope_key,
        "found": True,
        **preference,
    }


def _empty_result(source: str, scope_key: str | None = None) -> dict[str, Any]:
    return {
        "source": source,
        "scopeKey": scope_key,
        "found": False,
        "preference": None,
        "createdBy": None,
        "updatedBy": None,
        "createdAt": None,
        "updatedAt": None,
    }


def _raise_preference_error(error: oracledb.DatabaseError) -> None:
    message = str(error)
    invalid_input_codes = (
        "ORA-20091",
        "ORA-20092",
        "ORA-20093",
        "ORA-20094",
        "ORA-20095",
        "ORA-20098",
    )
    if any(code in message for code in invalid_input_codes):
        raise ValueError("A configuração ou o escopo informado é inválido.") from error
    if "ORA-20096" in message:
        raise RuntimeError(
            "Não foi possível salvar a configuração no escopo informado."
        ) from error
    if "ORA-20097" in message:
        raise PreferenceNotFoundError(
            "Configuração não encontrada no tipo e escopo selecionados."
        ) from error
    raise error
