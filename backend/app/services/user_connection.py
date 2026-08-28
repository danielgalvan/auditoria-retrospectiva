"""Abertura de conexão Oracle com o contexto compatível com o Tasy."""

from typing import Any

from app.database.connection import get_connection


TASY_NLS_STATEMENTS = (
    "ALTER SESSION SET NLS_DATE_FORMAT = 'DD/MM/RR'",
    "ALTER SESSION SET NLS_DATE_LANGUAGE = 'BRAZILIAN PORTUGUESE'",
    "ALTER SESSION SET NLS_NUMERIC_CHARACTERS = ',.'",
)


def initialize_user_context(connection: Any, username: str, establishment: int) -> None:
    """Define NLS, usuário e estabelecimento no estado da conexão Oracle."""
    cursor = connection.cursor()
    try:
        for statement in TASY_NLS_STATEMENTS:
            cursor.execute(statement)
        cursor.execute(
            """
            BEGIN
                wheb_usuario_pck.set_nm_usuario(:username);
                wheb_usuario_pck.set_cd_estabelecimento(:establishment);
            END;
            """,
            {"username": username, "establishment": establishment},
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
