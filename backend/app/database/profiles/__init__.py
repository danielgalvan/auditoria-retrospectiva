"""Carrega perfis locais, com templates seguros como padrão."""

import importlib
import os
from collections.abc import Mapping
from typing import Any

PROFILE_NAMES = ("production", "homologation", "development")


def _get_profile_connections(profile_name: str) -> tuple[str, ...]:
    local_module = f"{__name__}.{profile_name}"
    try:
        profile = importlib.import_module(local_module)
    except ModuleNotFoundError as error:
        if error.name != local_module:
            raise
        profile = importlib.import_module(
            f"app.database.profile_templates.{profile_name}"
        )

    connections = getattr(profile, "CONNECTIONS", None)
    if not isinstance(connections, tuple) or not all(
        isinstance(connection, str) for connection in connections
    ):
        raise RuntimeError(
            f"O perfil Oracle '{profile_name}' deve declarar CONNECTIONS como tupla de nomes."
        )
    return connections


def select_profile_databases(
    configured_databases: Mapping[str, Any], profile_name: str | None = None
) -> dict[str, Any]:
    """Restringe DATABASES às conexões declaradas no perfil ativo."""
    selected_profile = (
        profile_name or os.getenv("APP_CONFIG_PROFILE", "development")
    ).strip().lower()
    if selected_profile not in PROFILE_NAMES:
        available_profiles = ", ".join(sorted(PROFILE_NAMES))
        raise RuntimeError(
            f"Perfil Oracle inválido: {selected_profile}. "
            f"Perfis disponíveis: {available_profiles}."
        )

    profile_connections = _get_profile_connections(selected_profile)
    return {
        connection_name: configured_databases[connection_name]
        for connection_name in profile_connections
        if connection_name in configured_databases
    }
