"""Dados do usuário necessários para inicializar a sessão local."""

from app.database.connection import get_connection
from app.services.admin.profiles.profile_auditors_data import (
    get_profile_catalog_access,
)
from app.services.admin.profiles.profile_switching_data import (
    get_available_profiles,
    resolve_profile_for_login,
)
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
    connection_name: str, username: str, profile_code: int | None
) -> tuple[bool, bool, str | None]:
    """Ativa o acesso inicial à configuração se não houver Gestão em nenhum cadastro."""
    db_connection = get_connection(connection_name)
    try:
        access = get_profile_catalog_access(db_connection, username, profile_code)
        bootstrap_role = access["bootstrapRole"]
        if not access["bootstrapMode"] or not bootstrap_role:
            return False, False, None
        return True, True, bootstrap_role
    finally:
        db_connection.close()
