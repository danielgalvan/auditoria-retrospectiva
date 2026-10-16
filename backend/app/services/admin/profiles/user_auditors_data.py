"""Consulta e manutenção dos papéis de auditoria atribuídos a usuários."""

import json
from typing import Any

import oracledb

from app.models.audit.audit_roles import AUDIT_ROLE_NAMES
from app.services.common.oracle_values import scalar_out


def get_user_auditor_catalog(
    connection: Any, search: str | None = None
) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_USUARIO_AUDITORIA_PCK.OBTER_CATALOGO",
            [search, output],
        )
        result_cursor = output.getvalue()
        users = []
        for (
            username,
            name,
            role,
            role_name,
            function_eligible,
            team_member,
            configured,
        ) in result_cursor.fetchall():
            normalized_role = str(role or "").strip().upper()
            is_eligible = function_eligible == "S"
            users.append(
                {
                    "username": str(username or "").strip(),
                    "name": str(name or username or "").strip(),
                    "role": normalized_role or None,
                    "roleName": AUDIT_ROLE_NAMES.get(normalized_role, role_name or ""),
                    "eligible": is_eligible,
                    "functionEligible": is_eligible,
                    "teamMember": team_member == "S",
                    "configured": configured == "S",
                    "status": (
                        "active"
                        if is_eligible and normalized_role
                        else "unconfigured"
                        if is_eligible
                        else "unavailable"
                    ),
                }
            )
        return users
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def get_user_auditor_role(connection: Any, username: str) -> str | None:
    cursor = connection.cursor()
    role = cursor.var(str, size=1)
    try:
        cursor.callproc(
            "INTERFACE_CADASTRO_USUARIO_AUDITORIA_PCK.OBTER_PAPEL_USUARIO",
            [username, role],
        )
        normalized = str(scalar_out(role.getvalue()) or "").strip().upper()
        return normalized if normalized in AUDIT_ROLE_NAMES else None
    finally:
        cursor.close()


def save_user_auditor_roles(
    connection: Any, usernames: list[str], role: str, updated_by: str
) -> int:
    cursor = connection.cursor()
    try:
        updated_count = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_CADASTRO_USUARIO_AUDITORIA_PCK.SALVAR_PAPEIS",
            [
                json.dumps(usernames, separators=(",", ":")),
                role,
                updated_by,
                updated_count,
            ],
        )
        connection.commit()
        return int(scalar_out(updated_count.getvalue()) or len(usernames))
    except oracledb.DatabaseError as error:
        connection.rollback()
        _raise_user_auditor_error(error)
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def delete_user_auditor_roles(connection: Any, usernames: list[str]) -> int:
    cursor = connection.cursor()
    try:
        deleted_count = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_CADASTRO_USUARIO_AUDITORIA_PCK.EXCLUIR_PAPEIS",
            [json.dumps(usernames, separators=(",", ":")), deleted_count],
        )
        connection.commit()
        return int(scalar_out(deleted_count.getvalue()) or len(usernames))
    except oracledb.DatabaseError as error:
        connection.rollback()
        _raise_user_auditor_error(error)
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def _raise_user_auditor_error(error: oracledb.DatabaseError) -> None:
    message = str(error)
    if "ORA-20043" in message:
        raise LookupError(
            "Usuário não encontrado entre os elegíveis da função 1284 ou dos grupos de auditoria."
        ) from error
    if "ORA-20047" in message:
        raise ValueError(
            "Visualização é permitida somente para usuários com a função 1284 liberada e sem grupo de auditoria."
        ) from error
    if "ORA-20048" in message:
        raise ValueError(
            "Enfermagem e Médica só podem ser atribuídos a usuários vinculados a um grupo de auditoria."
        ) from error
    if "ORA-20044" in message:
        raise ValueError(
            "Não é possível remover ou alterar o último usuário Gestão elegível."
        ) from error
    if "ORA-20045" in message:
        raise LookupError("Configuração de papel do usuário não encontrada.") from error
    if "ORA-20046" in message:
        raise ValueError(
            "Informe uma lista de usuários sem duplicidades."
        ) from error
    raise error
