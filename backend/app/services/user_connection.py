"""Abertura de conexão Oracle com o contexto compatível com o Tasy."""

from typing import Any

from app.database.connection import get_connection


TASY_NLS_STATEMENTS = (
    "ALTER SESSION SET NLS_DATE_FORMAT = 'DD/MM/RR'",
    "ALTER SESSION SET NLS_DATE_LANGUAGE = 'BRAZILIAN PORTUGUESE'",
    "ALTER SESSION SET NLS_NUMERIC_CHARACTERS = ',.'",
)

USER_INITIAL_PROFILE_SQL = """
    SELECT NVL(
        cd_perfil_inicial,
        (
            SELECT cd_perfil
            FROM usuario_perfil
            WHERE nm_usuario = u.nm_usuario
            ORDER BY obter_desc_perfil(cd_perfil), cd_perfil
            FETCH FIRST 1 ROW ONLY
        )
    )
    FROM usuario u
    WHERE u.nm_usuario = :username
"""


def initialize_user_context(connection: Any, username: str, establishment: int) -> None:
    """Define NLS, usuário e estabelecimento no estado da conexão Oracle."""
    cursor = connection.cursor()
    try:
        for statement in TASY_NLS_STATEMENTS:
            cursor.execute(statement)
        cursor.execute(USER_INITIAL_PROFILE_SQL, {"username": username})
        profile_row = cursor.fetchone()
        initial_profile = profile_row[0] if profile_row else None
        cursor.execute(
            """
            BEGIN
                wheb_usuario_pck.set_nm_usuario(:username);
                wheb_usuario_pck.set_cd_estabelecimento(:establishment);
                wheb_usuario_pck.set_cd_perfil(:initial_profile);
            END;
            """,
            {
                "username": username,
                "establishment": establishment,
                "initial_profile": initial_profile,
            },
        )
    finally:
        cursor.close()


def get_user_connection(connection_name: str, session: dict[str, Any]):
    """Abre a conexão e restaura o contexto do usuário autenticado nela."""
    connection = get_connection(connection_name)
    try:
        initialize_user_context(
            connection,
            session["username"],
            int(session.get("establishment", 1)),
        )
        return connection
    except Exception:
        connection.close()
        raise
