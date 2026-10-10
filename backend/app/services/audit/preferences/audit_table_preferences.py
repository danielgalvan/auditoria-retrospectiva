"""Regras de resolução e transação para preferências da tabela de auditorias."""

import json
from typing import Any

import oracledb

from app.services.audit.preferences.audit_table_preference_context import (
    PREFERENCE_SOURCE_CODES,
    PREFERENCE_SOURCE_ORDER,
    _normalized_context,
    _normalized_scope,
    _normalized_source,
    _preference_context_code,
    _preference_type_code,
    _validate_context_scope,
    _validate_context_source,
)
from app.services.audit.preferences.audit_table_preference_repository import (
    delete_preference,
    get_preference,
    save_preference,
)
from app.services.audit.preferences.audit_table_preference_session import (
    _require_session_scope,
    _session_scopes,
    _session_username,
)
from app.services.audit.preferences.audit_table_preference_support import (
    PreferenceNotFoundError as PreferenceNotFoundError,
    _empty_result,
    _preference_result,
    _raise_preference_error,
)
from app.services.common.oracle_values import scalar_out


def resolve_audit_table_preference(
    connection: Any,
    session: dict[str, Any],
    preference_type: str,
    source: str | None = "auto",
    context: str = "audit_list",
) -> dict[str, Any]:
    """Busca uma preferência pelo escopo escolhido ou pela precedência padrão.

    A identidade e as chaves de perfil/área vêm da sessão do servidor.
    Para a listagem, a precedência automática é Usuário → Perfil → Área.
    Itens faturados aceitam somente preferências de usuário. Uma origem
    explícita consulta somente aquele escopo, sem fallback silencioso.
    """
    preference_code = _preference_type_code(preference_type)
    normalized_context = _normalized_context(context)
    context_code = _preference_context_code(normalized_context, preference_type)
    normalized_source = _normalized_source(source)

    if normalized_source == "system":
        return _empty_result("system")

    _validate_context_source(normalized_context, normalized_source)
    scopes = _session_scopes(session)
    sources = (
        ("user",)
        if normalized_context in {"billing_items", "account_details"}
        else PREFERENCE_SOURCE_ORDER
        if normalized_source == "auto"
        else (normalized_source,)
    )

    for scope_name in sources:
        scope_key = scopes.get(scope_name)
        if scope_key is None:
            if normalized_source != "auto":
                return _empty_result(scope_name)
            continue

        preference = get_preference(
            connection,
            preference_code,
            PREFERENCE_SOURCE_CODES[scope_name],
            scope_key,
            context_code,
        )
        if preference is not None:
            return _preference_result(scope_name, scope_key, preference)

        if normalized_source != "auto":
            return _empty_result(scope_name, scope_key)

    return _empty_result("system")


def save_audit_table_preference(
    connection: Any,
    session: dict[str, Any],
    preference_type: str,
    target_scope: str,
    preference: dict[str, Any],
    context: str = "audit_list",
) -> dict[str, Any]:
    """Valida a sessão e salva a configuração no escopo solicitado."""
    preference_code = _preference_type_code(preference_type)
    normalized_context = _normalized_context(context)
    context_code = _preference_context_code(normalized_context, preference_type)
    normalized_scope = _normalized_scope(target_scope)
    _validate_context_scope(normalized_context, normalized_scope)
    if not isinstance(preference, dict):
        raise ValueError("A configuração deve ser um objeto JSON.")

    scope_key = _require_session_scope(session, normalized_scope, "save")
    username = _session_username(session)
    if not username:
        raise LookupError("Não foi possível identificar o usuário da sessão.")

    try:
        serialized_preference = json.dumps(
            preference,
            ensure_ascii=False,
            separators=(",", ":"),
            allow_nan=False,
        )
    except (TypeError, ValueError) as error:
        raise ValueError("A configuração deve conter somente valores JSON válidos.") from error

    scope_code = PREFERENCE_SOURCE_CODES[normalized_scope]
    try:
        sequence_output = save_preference(
            connection,
            preference_code,
            scope_code,
            scope_key,
            serialized_preference,
            username,
            context_code,
        )
        connection.commit()
        sequence = scalar_out(sequence_output)
        return {
            "preferenceSequence": int(sequence) if sequence is not None else None,
            "preferenceType": str(preference_type).strip().lower(),
            "targetScope": normalized_scope,
            "scopeKey": scope_key,
            "preference": preference,
            "updatedBy": username,
        }
    except oracledb.DatabaseError as error:
        connection.rollback()
        _raise_preference_error(error)
    except Exception:
        connection.rollback()
        raise


def delete_audit_table_preference(
    connection: Any,
    session: dict[str, Any],
    preference_type: str,
    target_scope: str,
    context: str = "audit_list",
    ignore_missing: bool = False,
) -> dict[str, Any]:
    """Exclui um escopo exato e resolve a próxima preferência disponível."""
    preference_code = _preference_type_code(preference_type)
    normalized_context = _normalized_context(context)
    context_code = _preference_context_code(normalized_context, preference_type)
    normalized_scope = _normalized_scope(target_scope)
    _validate_context_scope(normalized_context, normalized_scope)
    if ignore_missing and normalized_context != "billing_items":
        raise ValueError("A exclusão idempotente está disponível somente para itens faturados.")

    scope_key = _require_session_scope(session, normalized_scope, "delete")
    scope_code = PREFERENCE_SOURCE_CODES[normalized_scope]
    try:
        removed = delete_preference(
            connection,
            preference_code,
            scope_code,
            scope_key,
            context_code,
            ignore_missing,
        )
        if not removed:
            connection.rollback()

        if normalized_context == "billing_items":
            next_preference = _empty_result("system")
        else:
            next_preference = resolve_audit_table_preference(
                connection,
                session,
                preference_type,
                source="auto",
                context=normalized_context,
            )
        if removed:
            connection.commit()
        return {
            "removed": removed,
            "preferenceType": str(preference_type).strip().lower(),
            "deletedScope": normalized_scope,
            "scopeKey": scope_key,
            "nextPreference": next_preference,
        }
    except oracledb.DatabaseError as error:
        connection.rollback()
        _raise_preference_error(error)
    except Exception:
        connection.rollback()
        raise
