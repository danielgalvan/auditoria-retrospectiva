"""Dados do usuário necessários para inicializar a sessão local."""

from app.database.connection import get_connection
from app.services.admin.catalogs.interface_configurations import (
    get_interface_configurations,
)
from app.services.admin.profiles.profile_switching_data import (
    get_available_profiles,
    resolve_profile_for_login,
)
from app.services.admin.profiles.user_auditors_data import get_user_auditor_catalog
from app.services.auth.session.user_establishment_data import (
    get_establishment_name,
    get_user_establishment,
)


def get_user_establishment_from_database(
    connection_name: str, username: str
) -> tuple[int, str]:
    """Busca o estabelecimento e seu nome para armazená-los na sessão."""
    db_connection = get_connection(connection_name)
    try:
        establishment = get_user_establishment(db_connection, username)
        return establishment, get_establishment_name(db_connection, establishment)
    finally:
        db_connection.close()


def get_user_profile_for_login_from_database(
    connection_name: str, username: str
) -> tuple[int | None, str, str | None]:
    """Restaura o perfil ativo e seu papel configurado para a sessão."""
    db_connection = get_connection(connection_name)
    try:
        profile_code, profile_name = resolve_profile_for_login(db_connection, username)
        profiles = get_available_profiles(db_connection, username)
        active_profile = next(
            (
                profile
                for profile in profiles
                if profile["profileCode"] == profile_code
            ),
            None,
        )
        profile_role = active_profile["role"] if active_profile else None
        return profile_code, profile_name, profile_role
    finally:
        db_connection.close()


def get_role_assignment_bootstrap_from_database(
    connection_name: str,
    username: str,
    profile_code: int | None,
) -> tuple[bool, bool, str | None]:
    """Informa se o modo usuário precisa de bootstrap e o papel do perfil ativo."""
    db_connection = get_connection(connection_name)
    try:
        configuration = get_interface_configurations(db_connection)
        if configuration["roleAssignmentMode"] != "user":
            return False, False, None

        users = get_user_auditor_catalog(db_connection)
        has_configured_user = any(
            user["eligible"] and user["role"] for user in users
        )
        if has_configured_user:
            return True, False, None

        profiles = get_available_profiles(
            db_connection,
            username,
            apply_user_role=False,
        )
        active_profile = next(
            (
                profile
                for profile in profiles
                if profile["profileCode"] == profile_code
            ),
            None,
        )
        profile_role = (
            str(active_profile["role"] or "").strip().upper()
            if active_profile
            else ""
        )
        return True, True, profile_role or None
    finally:
        db_connection.close()
