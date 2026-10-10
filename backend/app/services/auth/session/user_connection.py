"""Abertura de conexão Oracle com o contexto compatível com o Tasy."""

from typing import Any

from app.database.connection import get_connection


def initialize_user_context(
    connection: Any,
    username: str,
    establishment: int,
    profile_code: int | None = None,
) -> None:
    """Inicializa o contexto Tasy da sessão por meio da package de usuário."""
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_USUARIO_PCK.INICIALIZAR_CONTEXTO",
            [username, establishment, profile_code],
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
            session.get("profile_code"),
        )
        return connection
    except Exception:
        connection.close()
        raise
