"""Consulta o catálogo de perfis elegíveis e mantém seus papéis na interface."""

import json
from typing import Any

import oracledb

from app.models.audit.audit_roles import AUDIT_ROLE_NAMES
from app.services.common.oracle_values import scalar_out


def _fetch_rows(connection: Any, procedure: str, parameters: list[Any]):
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(procedure, [*parameters, output])
        result_cursor = output.getvalue()
        return result_cursor.fetchall()
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def get_profile_catalog(connection: Any, search: str | None = None) -> list[dict[str, Any]]:
    rows = _fetch_rows(
        connection,
        "INTERFACE_CADASTRO_PERFIL_AUDITORIA_PCK.OBTER_CATALOGO",
        [search],
    )
    return [
        {
            "profileCode": int(row[0]),
            "description": str(row[1] or "").strip(),
            "role": row[2],
            "roleName": AUDIT_ROLE_NAMES.get(row[2], row[3]),
            "configurationStatus": row[4] if row[4] in {"A", "I"} else None,
            "eligible": row[5] == "S",
            "status": _configuration_status(row[4], row[5] == "S"),
        }
        for row in rows
    ]


def _configuration_status(configuration_status: str, eligible: bool) -> str:
    if not eligible:
        return "unavailable"
    if configuration_status == "A":
        return "active"
    if configuration_status == "I":
        return "inactive"
    return "unconfigured"


def get_profile_catalog_access(
    connection: Any, username: str, profile_code: int | None
) -> dict[str, bool]:
    cursor = connection.cursor()
    try:
        bootstrap_mode = cursor.var(str, size=1)
        can_manage = cursor.var(str, size=1)
        cursor.callproc(
            "INTERFACE_CADASTRO_PERFIL_AUDITORIA_PCK.OBTER_ACESSO",
            [username, profile_code, bootstrap_mode, can_manage],
        )
        return {
            "bootstrapMode": str(scalar_out(bootstrap_mode.getvalue()) or "").strip() == "S",
            "canManage": str(scalar_out(can_manage.getvalue()) or "").strip() == "S",
        }
    finally:
        cursor.close()


def save_profile_role(
    connection: Any, profile_code: int, role: str, username: str
) -> None:
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_CADASTRO_PERFIL_AUDITORIA_PCK.SALVAR_PAPEL",
            [profile_code, role, username],
        )
        connection.commit()
    except oracledb.DatabaseError as error:
        connection.rollback()
        _raise_profile_error(error)
    finally:
        cursor.close()


def save_profile_roles(
    connection: Any, profile_codes: list[int], role: str, username: str
) -> int:
    cursor = connection.cursor()
    try:
        updated_count = cursor.var(oracledb.NUMBER)
        cursor.callproc(
            "INTERFACE_CADASTRO_PERFIL_AUDITORIA_PCK.SALVAR_PAPEIS",
            [json.dumps(profile_codes, separators=(",", ":")), role, username, updated_count],
        )
        connection.commit()
        return int(scalar_out(updated_count.getvalue()) or len(profile_codes))
    except oracledb.DatabaseError as error:
        connection.rollback()
        _raise_profile_error(error)
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def inactivate_profile_role(connection: Any, profile_code: int, username: str) -> None:
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_CADASTRO_PERFIL_AUDITORIA_PCK.INATIVAR_PAPEL",
            [profile_code, username],
        )
        connection.commit()
    except oracledb.DatabaseError as error:
        connection.rollback()
        _raise_profile_error(error)
    finally:
        cursor.close()


def delete_profile_role(connection: Any, profile_code: int) -> None:
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_CADASTRO_PERFIL_AUDITORIA_PCK.EXCLUIR_PAPEL",
            [profile_code],
        )
        connection.commit()
    except oracledb.DatabaseError as error:
        connection.rollback()
        _raise_profile_error(error)
    finally:
        cursor.close()


def _raise_profile_error(error: oracledb.DatabaseError) -> None:
    message = str(error)
    if "ORA-20023" in message:
        raise LookupError("Perfil ativo e elegível não encontrado no catálogo do Tasy.") from error
    if "ORA-20024" in message:
        raise ValueError("Não é possível remover ou alterar o último perfil Gestão elegível.") from error
    if "ORA-20025" in message:
        raise LookupError("Configuração ativa do perfil não encontrada.") from error
    if "ORA-20026" in message:
        raise LookupError("Configuração do perfil não encontrada.") from error
    raise error
