"""Consulta o estabelecimento padrão do usuário no Tasy."""

from typing import Any


DEFAULT_ESTABLISHMENT = 1
DEFAULT_ESTABLISHMENT_NAME = "Estabelecimento não informado"
DEFAULT_PROFILE_NAME = "Perfil não informado"


def get_user_establishment(connection: Any, username: str) -> int:
    """Retorna o estabelecimento padrão do usuário, com fallback para 1."""
    cursor = connection.cursor()

    try:
        cursor.execute(
            """
            SELECT cd_estabelecimento
            FROM usuario
            WHERE nm_usuario = :username
            """,
            {"username": username},
        )
        row = cursor.fetchone()
        return int(row[0]) if row and row[0] is not None else DEFAULT_ESTABLISHMENT
    finally:
        cursor.close()


def get_establishment_name(connection: Any, establishment: int) -> str:
    """Retorna o nome de exibição do estabelecimento."""
    cursor = connection.cursor()

    try:
        cursor.execute(
            """
            SELECT nm_fantasia_estab
            FROM estabelecimento
            WHERE cd_estabelecimento = :establishment
            """,
            {"establishment": establishment},
        )
        row = cursor.fetchone()
        return str(row[0]).strip() if row and row[0] else DEFAULT_ESTABLISHMENT_NAME
    finally:
        cursor.close()


def get_user_profile_name(connection: Any, username: str) -> str:
    """Retorna o nome do perfil inicial configurado para o usuário."""
    cursor = connection.cursor()
    try:
        cursor.execute(
            """
            SELECT obter_desc_perfil(
                NVL(
                    u.cd_perfil_inicial,
                    (
                        SELECT cd_perfil
                        FROM usuario_perfil
                        WHERE nm_usuario = u.nm_usuario
                        ORDER BY obter_desc_perfil(cd_perfil), cd_perfil
                        FETCH FIRST 1 ROW ONLY
                    )
                )
            )
            FROM usuario u
            WHERE u.nm_usuario = :username
            """,
            {"username": username},
        )
        row = cursor.fetchone()
        return str(row[0]).strip() if row and row[0] else DEFAULT_PROFILE_NAME
    finally:
        cursor.close()
