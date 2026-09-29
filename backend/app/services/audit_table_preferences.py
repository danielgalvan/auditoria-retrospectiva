"""Resolve preferências da tabela de auditorias por escopo autenticado."""

import json
from typing import Any

import oracledb

from app.services.oracle_values import scalar_out

PREFERENCE_TYPE_CODES = {"layout": "L", "multi_sort": "O"}
PREFERENCE_SOURCE_CODES = {"user": "U", "profile": "P", "area": "A"}
PREFERENCE_SOURCE_ORDER = ("user", "profile", "area")
PREFERENCE_SOURCES = (*PREFERENCE_SOURCE_ORDER, "system")
AREA_ROLES = {"G", "E", "M"}


class PreferenceNotFoundError(LookupError):
    """Indica que não existe configuração no tipo e escopo solicitados."""


def resolve_audit_table_preference(
    connection: Any,
    session: dict[str, Any],
    preference_type: str,
    source: str | None = "auto",
) -> dict[str, Any]:
    """Busca uma preferência pelo escopo escolhido ou pela precedência padrão.

    A identidade e as chaves de perfil/área são sempre extraídas da sessão do
    servidor. ``source="auto"`` aplica Usuário → Perfil → Área → padrão do sistema.
    Uma origem explícita consulta somente aquele escopo, sem fallback silencioso.
    A preferência ``system`` é mantida no frontend; neste resultado, ``None`` em
    ``preference`` sinaliza que o consumidor deve usar o padrão embutido.
    """
    preference_code = _preference_type_code(preference_type)

    normalized_source = str(source or "auto").strip().lower()
    if normalized_source != "auto" and normalized_source not in PREFERENCE_SOURCES:
        raise ValueError("Origem inválida. Use auto, user, profile, area ou system.")

    if normalized_source == "system":
        return _empty_result("system")

    scopes = _session_scopes(session)
    sources = (
        PREFERENCE_SOURCE_ORDER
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
) -> dict[str, Any]:
    """Salva a configuração no destino informado, independente da origem lida."""
    preference_code = _preference_type_code(preference_type)
    normalized_scope = str(target_scope).strip().lower()
    scope_code = PREFERENCE_SOURCE_CODES.get(normalized_scope)
    if scope_code is None:
        raise ValueError("Destino inválido. Use user, profile ou area.")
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
) -> dict[str, Any]:
    """Exclui um escopo exato e resolve a próxima preferência disponível."""
    preference_code = _preference_type_code(preference_type)
    normalized_scope = str(target_scope).strip().lower()
    scope_code = PREFERENCE_SOURCE_CODES.get(normalized_scope)
    if scope_code is None:
        raise ValueError("Destino inválido. Use user, profile ou area.")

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
        cursor.callproc(
            "INTERFACE_PREFERENCIA_AUDITORIA_PCK.EXCLUIR",
            [preference_code, scope_code, scope_key],
        )
        next_preference = resolve_audit_table_preference(
            connection,
            session,
            preference_type,
            source="auto",
        )
        connection.commit()
        return {
            "removed": True,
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


def _preference_type_code(preference_type: str) -> str:
    normalized_type = str(preference_type).strip().lower()
    preference_code = PREFERENCE_TYPE_CODES.get(normalized_type)
    if preference_code is None:
        raise ValueError("Tipo de preferência inválido. Use 'layout' ou 'multi_sort'.")
    return preference_code


def _session_scopes(session: dict[str, Any]) -> dict[str, str | None]:
    username = session.get("username")
    profile_code = session.get("profile_code")
    profile_role = session.get("profile_role")

    normalized_user = (
        str(username).strip().upper() if username is not None else ""
    )
    normalized_role = (
        str(profile_role).strip().upper() if profile_role is not None else ""
    )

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
) -> dict[str, Any] | None:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_PREFERENCIA_AUDITORIA_PCK.OBTER",
            [preference_code, scope_code, scope_key, output],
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
            raw_preference
            if isinstance(raw_preference, dict)
            else json.loads(raw_preference)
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
