"""Adaptadores de autorização às áreas de auditoria calculada no Oracle."""

from typing import Any


def _oracle_access(connection: Any, function_name: str, parameters: list[Any]) -> bool:
    cursor = connection.cursor()
    try:
        result = cursor.callfunc(function_name, str, parameters)
        return str(result or "N").strip().upper() == "S"
    finally:
        cursor.close()


def profile_can_edit_audits(connection: Any, profile_role: str | None) -> bool:
    """Delega ao Oracle a regra de edição para o papel efetivo da sessão."""
    return _oracle_access(
        connection,
        "INTERFACE_AUDITORIA_ACESSO_PCK.PAPEL_PODE_EDITAR",
        [profile_role],
    )


def get_second_consultation_edit_code(
    connection: Any,
    audit_number: int,
    group_sequence: int | None,
    username: str | None,
    profile_role: str | None,
    access_mode: str | None,
    status_code: str | None,
    finalized: bool | str | None,
    reason_code: str | None,
) -> str:
    cursor = connection.cursor()
    try:
        result = cursor.callfunc(
            "INTERFACE_AUDITORIA_ACESSO_PCK.VALIDAR_EDICAO_SEG_CONSULTA",
            str,
            [
                audit_number,
                group_sequence,
                username,
                profile_role,
                access_mode,
                status_code,
                "S" if finalized is True or str(finalized or "").strip().upper() == "S" else "N",
                reason_code,
            ],
        )
        return str(result or "NOT_FOUND").strip().upper()
    finally:
        cursor.close()


def has_active_regular_audit_group_access(
    connection: Any,
    establishment: int,
    username: str | None,
    profile_role: str | None = None,
) -> bool:
    """Consulta no Oracle se o perfil pode acessar a área principal de auditoria."""
    return _oracle_access(
        connection,
        "INTERFACE_AUDITORIA_ACESSO_PCK.PODE_ACESSAR_AUDITORIA",
        [establishment, username, profile_role],
    )


def has_active_second_consultation_group_access(
    connection: Any,
    establishment: int,
    username: str | None,
    profile_role: str | None = None,
) -> bool:
    """Consulta no Oracle o acesso à área configurada para Segunda Consulta."""
    return _oracle_access(
        connection,
        "INTERFACE_AUDITORIA_ACESSO_PCK.PODE_ACESSAR_SEGUNDA_CONSULTA",
        [establishment, username, profile_role],
    )


def is_second_consultation_group_auditor(
    connection: Any,
    audit_number: int,
    group_sequence: int | None,
    username: str | None,
) -> bool:
    """Confirma no Oracle o vínculo ativo ao grupo S atual da análise."""
    return _oracle_access(
        connection,
        "INTERFACE_AUDITORIA_ACESSO_PCK.AUDITOR_ATIVO_GRUPO_SEG_CONSULTA",
        [audit_number, group_sequence, username],
    )
