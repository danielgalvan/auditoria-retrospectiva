"""Consulta grupos de auditoria e mantém o papel de cada grupo."""

from typing import Any

import oracledb

from app.models.audit.audit_roles import GROUP_AUDITOR_ROLE_NAMES
from app.services.common.oracle_values import scalar_out


def get_groups_by_classification(
    connection: Any, classification_sequence: int, establishment: int
) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_GRUPO_AUDITOR_PCK.OBTER_GRUPOS",
            [classification_sequence, establishment, output],
        )
        result_cursor = output.getvalue()
        return [
            {
                "sequence": int(row[0]),
                "name": str(row[1] or "").strip(),
                "classificationSequence": int(row[2]),
                "establishment": int(row[3]),
                "configurationSequence": (
                    int(row[4]) if row[4] is not None else None
                ),
                "role": row[5],
                "roleName": GROUP_AUDITOR_ROLE_NAMES.get(row[5], row[6]),
                "configurationStatus": row[7],
                "configured": row[8] == "S",
            }
            for row in result_cursor.fetchall()
        ]
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def save_group_auditor_role(
    connection: Any,
    classification_sequence: int,
    group_sequence: int,
    establishment: int,
    role: str,
    username: str,
) -> int:
    """Inclui ou altera o papel de um grupo ativo na classificação habilitada."""
    cursor = connection.cursor()
    try:
        configuration_sequence = cursor.var(int)
        cursor.callproc(
            "INTERFACE_CADASTRO_GRUPO_AUDITOR_PCK.SALVAR_PAPEL",
            [
                classification_sequence,
                group_sequence,
                establishment,
                role,
                username,
                configuration_sequence,
            ],
        )
        connection.commit()
        return int(scalar_out(configuration_sequence.getvalue()))
    except oracledb.DatabaseError as error:
        connection.rollback()
        _raise_group_role_error(error)
    finally:
        cursor.close()


def save_group_auditor_roles(
    connection: Any,
    classification_sequence: int,
    group_sequences: list[int],
    establishment: int,
    role: str,
    username: str,
) -> int:
    """Aplica um papel a vários grupos em uma única transação."""
    cursor = connection.cursor()
    try:
        for group_sequence in group_sequences:
            configuration_sequence = cursor.var(int)
            cursor.callproc(
                "INTERFACE_CADASTRO_GRUPO_AUDITOR_PCK.SALVAR_PAPEL",
                [
                    classification_sequence,
                    group_sequence,
                    establishment,
                    role,
                    username,
                    configuration_sequence,
                ],
            )
        connection.commit()
        return len(group_sequences)
    except oracledb.DatabaseError as error:
        connection.rollback()
        _raise_group_role_error(error)
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def _raise_group_role_error(error: oracledb.DatabaseError) -> None:
    if "ORA-20013" in str(error):
        raise ValueError(
            "A classificação não está habilitada ou ativa para este estabelecimento."
        ) from error
    if "ORA-20014" in str(error):
        raise LookupError(
            "Grupo ativo não encontrado para a classificação e o estabelecimento informados."
        ) from error
    raise error


def remove_group_auditor_role(
    connection: Any,
    classification_sequence: int,
    group_sequence: int,
    establishment: int,
) -> None:
    """Exclui fisicamente a configuração do papel do grupo."""
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_CADASTRO_GRUPO_AUDITOR_PCK.EXCLUIR_PAPEL",
            [classification_sequence, group_sequence, establishment],
        )
        connection.commit()
    except oracledb.DatabaseError as error:
        connection.rollback()
        if "ORA-20016" in str(error):
            raise LookupError("Configuração do grupo não encontrada.") from error
        raise
    finally:
        cursor.close()


def reset_group_auditor_roles(
    connection: Any,
    classification_sequence: int,
    group_sequences: list[int],
    establishment: int,
) -> int:
    """Remove os papéis selecionados para que os grupos voltem a não configurados."""
    cursor = connection.cursor()
    try:
        for group_sequence in group_sequences:
            cursor.callproc(
                "INTERFACE_CADASTRO_GRUPO_AUDITOR_PCK.EXCLUIR_PAPEL",
                [classification_sequence, group_sequence, establishment],
            )
        connection.commit()
        return len(group_sequences)
    except oracledb.DatabaseError as error:
        connection.rollback()
        if "ORA-20016" in str(error):
            raise LookupError("Uma configuração de grupo não foi encontrada.") from error
        raise
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def disable_group_auditor_role(
    connection: Any,
    classification_sequence: int,
    group_sequence: int,
    establishment: int,
    username: str,
) -> None:
    """Inativa a configuração do papel, preservando o histórico."""
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_CADASTRO_GRUPO_AUDITOR_PCK.INATIVAR_PAPEL",
            [classification_sequence, group_sequence, establishment, username],
        )
        connection.commit()
    except oracledb.DatabaseError as error:
        connection.rollback()
        if "ORA-20015" in str(error):
            raise LookupError("Configuração ativa do grupo não encontrada.") from error
        raise
    finally:
        cursor.close()
