"""Dados do usuário necessários para inicializar a sessão local."""

from app.database.connection import get_connection
from app.services.user_establishment_data import (
    get_establishment_name,
    get_user_establishment,
)
from app.services.profile_switching_data import resolve_profile_for_login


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
) -> tuple[int | None, str]:
    """Restaura o último perfil elegível ou usa o perfil inicial do Tasy."""
    db_connection = get_connection(connection_name)
    try:
        return resolve_profile_for_login(db_connection, username)
    finally:
        db_connection.close()
