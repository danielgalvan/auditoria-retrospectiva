"""Consulta perfis elegíveis e persiste a última escolha do usuário."""

from typing import Any

import oracledb

from app.models.audit.audit_roles import AUDIT_ROLE_NAMES
from app.services.admin.catalogs.interface_configurations import (
    get_interface_configurations,
)
from app.services.auth.session.user_establishment_data import DEFAULT_PROFILE_NAME, get_user_profile_code
from app.services.admin.profiles.user_auditors_data import (
    get_user_auditor_role,
)


def resolve_profile_for_login(connection: Any, username: str) -> tuple[int | None, str]:
    """Retorna o último perfil ainda autorizado ou o perfil inicial do Tasy."""
    initial_profile = get_user_profile_code(connection, username)
    cursor = connection.cursor()
    effective_profile = cursor.var(oracledb.NUMBER)
    description = cursor.var(str, size=255)
    try:
        cursor.callproc(
            "INTERFACE_PERFIL_SESSAO_PCK.RESOLVER_PERFIL_LOGIN",
            [username, initial_profile, effective_profile, description],
        )
        profile_code = effective_profile.getvalue()
        profile_name = description.getvalue()
        return (
            int(profile_code) if profile_code is not None else None,
            str(profile_name).strip() if profile_name else DEFAULT_PROFILE_NAME,
        )
    finally:
        cursor.close()


def get_available_profiles(
    connection: Any,
    username: str,
    *,
    apply_user_role: bool = True,
) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_PERFIL_SESSAO_PCK.OBTER_PERFIS_USUARIO",
            [username, output],
        )
        result_cursor = output.getvalue()
        profiles = [
            {
                "profileCode": int(row[0]),
                "description": str(row[1] or "").strip(),
                "role": str(row[2] or "").strip(),
                "roleName": AUDIT_ROLE_NAMES.get(str(row[2] or "").strip(), ""),
            }
            for row in result_cursor.fetchall()
        ]
        if not apply_user_role:
            return profiles

        configuration = get_interface_configurations(connection)
        if configuration["roleAssignmentMode"] != "user":
            return profiles

        user_role = get_user_auditor_role(connection, username)
        role_name = AUDIT_ROLE_NAMES.get(user_role, "")
        return [
            {**profile, "role": user_role or "", "roleName": role_name}
            for profile in profiles
        ]
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def save_last_profile(connection: Any, username: str, profile_code: int) -> None:
    """Valida no Oracle e grava a última escolha na tabela da interface."""
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_PERFIL_SESSAO_PCK.SALVAR_ULTIMO_PERFIL",
            [username, profile_code],
        )
    except oracledb.DatabaseError as error:
        if "ORA-20051" in str(error):
            raise LookupError(
                "Esse perfil não está mais disponível para o usuário. Atualize a lista e tente novamente."
            ) from error
        raise
    finally:
        cursor.close()
