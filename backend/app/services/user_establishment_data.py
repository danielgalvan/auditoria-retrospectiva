"""Consulta o estabelecimento padrão do usuário no Tasy."""

from typing import Any
import oracledb

DEFAULT_ESTABLISHMENT = 1
DEFAULT_ESTABLISHMENT_NAME = "Estabelecimento não informado"
DEFAULT_PROFILE_NAME = "Perfil não informado"


def get_user_establishment(connection: Any, username: str) -> int:
    """Retorna o estabelecimento padrão do usuário, com fallback para 1."""
    cursor = connection.cursor()
    out = cursor.var(int)

    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_USUARIO_PCK.ESTABELECIMENTO", [username, out]
        )
        value = out.getvalue()
        return int(value) if value is not None else DEFAULT_ESTABLISHMENT
    finally:
        cursor.close()


def get_establishment_name(connection: Any, establishment: int) -> str:
    """Retorna o nome de exibição do estabelecimento."""
    cursor = connection.cursor()
    out = cursor.var(str)

    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_USUARIO_PCK.NOME_ESTABELECIMENTO", [establishment, out]
        )
        value = out.getvalue()
        return str(value).strip() if value else DEFAULT_ESTABLISHMENT_NAME
    finally:
        cursor.close()


def get_user_profile_name(connection: Any, username: str) -> str:
    """Retorna o nome do perfil inicial configurado para o usuário."""
    cursor = connection.cursor()
    out = cursor.var(str)
    try:
        cursor.callproc("INTERFACE_AUDITORIA_USUARIO_PCK.NOME_PERFIL", [username, out])
        value = out.getvalue()
        return str(value).strip() if value else DEFAULT_PROFILE_NAME
    finally:
        cursor.close()


def get_user_profile_code(connection: Any, username: str) -> int | None:
    """Retorna o código do perfil inicial/fallback configurado para o usuário."""
    cursor = connection.cursor()
    out = cursor.var(int)
    try:
        cursor.callproc("INTERFACE_AUDITORIA_USUARIO_PCK.PERFIL_INICIAL", [username, out])
        value = out.getvalue()
        return int(value) if value is not None else None
    finally:
        cursor.close()
