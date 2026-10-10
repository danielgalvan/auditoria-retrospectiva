"""Resolução das chaves de escopo a partir da sessão autenticada."""

from typing import Any

AREA_ROLES = {"G", "E", "M"}

_MISSING_SCOPE_MESSAGES = {
    "save": {
        "user": "Não foi possível identificar o usuário da sessão.",
        "profile": "Não há perfil ativo na sessão para salvar esta configuração.",
        "area": "O perfil ativo não possui Gestão, Enfermagem ou Médica configurado.",
    },
    "delete": {
        "user": "Não foi possível identificar o usuário da sessão.",
        "profile": "Não há perfil ativo na sessão para excluir esta configuração.",
        "area": "O perfil ativo não possui Gestão, Enfermagem ou Médica configurado.",
    },
}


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


def _require_session_scope(
    session: dict[str, Any], scope: str, operation: str
) -> str:
    scope_key = _session_scopes(session).get(scope)
    if scope_key is None:
        raise LookupError(_MISSING_SCOPE_MESSAGES[operation][scope])
    return scope_key


def _session_username(session: dict[str, Any]) -> str:
    return str(session.get("username") or "").strip()
