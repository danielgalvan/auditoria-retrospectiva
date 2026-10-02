"""Resolve preferências da tabela de auditorias por escopo autenticado."""

import json
from typing import Any

import oracledb

from app.services.oracle_values import scalar_out
from app.services.audit_table_preference_support import (
    PREFERENCE_SOURCE_CODES,
    PREFERENCE_SOURCE_ORDER,
    PREFERENCE_SOURCES,
    PreferenceNotFoundError,
    _empty_result,
    _get_preference,
    _normalized_context,
    _preference_context_code,
    _preference_result,
    _preference_type_code,
    _raise_preference_error,
    _session_scopes,
)


def resolve_audit_table_preference(
    connection: Any,
    session: dict[str, Any],
    preference_type: str,
    source: str | None = "auto",
    context: str = "audit_list",
) -> dict[str, Any]:
    """Busca uma preferência pelo escopo escolhido ou pela precedência padrão.

    A identidade e as chaves de perfil/área são sempre extraídas da sessão do
    servidor. ``source="auto"`` aplica Usuário → Perfil → Área → padrão do sistema
    no contexto da listagem; itens faturados são sempre específicos do usuário.
    Uma origem explícita consulta somente aquele escopo, sem fallback silencioso.
    A preferência ``system`` é mantida no frontend; neste resultado, ``None`` em
    ``preference`` sinaliza que o consumidor deve usar o padrão embutido.
    """
    preference_code = _preference_type_code(preference_type)
    normalized_context = _normalized_context(context)
    context_code = _preference_context_code(normalized_context, preference_type)

    normalized_source = str(source or "auto").strip().lower()
    if normalized_source != "auto" and normalized_source not in PREFERENCE_SOURCES:
        raise ValueError("Origem inválida. Use auto, user, profile, area ou system.")

    if normalized_source == "system":
        return _empty_result("system")

    scopes = _session_scopes(session)
    if normalized_context == "billing_items" and normalized_source in {"profile", "area"}:
        raise ValueError("Itens faturados aceitam preferência somente por usuário.")
    sources = (
        ("user",)
        if normalized_context == "billing_items"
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

        preference = _get_preference(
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
    """Salva a configuração no destino informado, independente da origem lida."""
    preference_code = _preference_type_code(preference_type)
    normalized_context = _normalized_context(context)
    context_code = _preference_context_code(normalized_context, preference_type)
    normalized_scope = str(target_scope).strip().lower()
    scope_code = PREFERENCE_SOURCE_CODES.get(normalized_scope)
    if scope_code is None:
        raise ValueError("Destino inválido. Use user, profile ou area.")
    if normalized_context == "billing_items" and normalized_scope != "user":
        raise ValueError("Itens faturados aceitam preferência somente por usuário.")
    if not isinstance(preference, dict):
        raise ValueError("A configuração deve ser um objeto JSON.")

    scope_key = _session_scopes(session).get(normalized_scope)
    if scope_key is None:
        missing_scope_messages = {
            "user": "Não foi possível identificar o usuário da sessão.",
            "profile": "Não há perfil ativo na sessão para salvar esta configuração.",
            "area": "O perfil ativo não possui Gestão, Enfermagem ou Médica configurado.",
        }
        raise LookupError(missing_scope_messages[normalized_scope])

    username = str(session.get("username") or "").strip()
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

    cursor = connection.cursor()
    try:
        preference_input = cursor.var(oracledb.DB_TYPE_CLOB)
        preference_input.setvalue(0, serialized_preference)
        sequence_output = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_PREFERENCIA_AUDITORIA_PCK.SALVAR",
            [
                preference_code,
                scope_code,
                scope_key,
                preference_input,
                username,
                sequence_output,
                context_code,
            ],
        )
        connection.commit()
        sequence = scalar_out(sequence_output.getvalue())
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
    finally:
        cursor.close()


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
    normalized_scope = str(target_scope).strip().lower()
    scope_code = PREFERENCE_SOURCE_CODES.get(normalized_scope)
    if scope_code is None:
        raise ValueError("Destino inválido. Use user, profile ou area.")
    if normalized_context == "billing_items" and normalized_scope != "user":
        raise ValueError("Itens faturados aceitam preferência somente por usuário.")
    if ignore_missing and normalized_context != "billing_items":
        raise ValueError("A exclusão idempotente está disponível somente para itens faturados.")

    scope_key = _session_scopes(session).get(normalized_scope)
    if scope_key is None:
        missing_scope_messages = {
            "user": "Não foi possível identificar o usuário da sessão.",
            "profile": "Não há perfil ativo na sessão para excluir esta configuração.",
            "area": "O perfil ativo não possui Gestão, Enfermagem ou Médica configurado.",
        }
        raise LookupError(missing_scope_messages[normalized_scope])

    cursor = connection.cursor()
    try:
        removed = True
        try:
            cursor.callproc(
                "INTERFACE_PREFERENCIA_AUDITORIA_PCK.EXCLUIR",
                [preference_code, scope_code, scope_key, context_code],
            )
        except oracledb.DatabaseError as error:
            if not (ignore_missing and "ORA-20097" in str(error)):
                raise
            connection.rollback()
            removed = False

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
    finally:
        cursor.close()
