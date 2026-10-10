"""Consulta e mantém classificações habilitadas para os grupos de auditoria."""

from datetime import date, datetime
from typing import Any

import oracledb

from app.services.common.oracle_values import scalar_out


def _iso_date(value: Any) -> str | None:
    if value is None:
        return None
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    return str(value)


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


def get_group_classification_catalog(
    connection: Any, establishment: int
) -> list[dict[str, Any]]:
    """Lista classificações ativas do Tasy e indica quais estão habilitadas."""
    rows = _fetch_rows(
        connection,
        "INTERFACE_CADASTRO_CLASSIF_GRUPO_PCK.OBTER_CATALOGO",
        [establishment],
    )
    return [
        {
            "classificationSequence": int(row[0]),
            "description": str(row[1] or "").strip(),
            "establishment": int(row[2]),
            "active": row[3] == "A",
            "configurationSequence": int(row[4]) if row[4] is not None else None,
            "configurationStatus": row[5],
            "enabled": row[6] == "S",
        }
        for row in rows
    ]


def get_configured_group_classifications(
    connection: Any, establishment: int
) -> list[dict[str, Any]]:
    """Lista somente classificações habilitadas no estabelecimento atual."""
    rows = _fetch_rows(
        connection,
        "INTERFACE_CADASTRO_CLASSIF_GRUPO_PCK.OBTER_HABILITADAS",
        [establishment],
    )
    return [
        {
            "configurationSequence": int(row[0]),
            "classificationSequence": int(row[1]),
            "description": str(row[2] or "").strip(),
            "establishment": int(row[3]),
            "status": row[4],
            "updatedBy": str(row[5] or "").strip(),
            "createdAt": _iso_date(row[6]),
            "updatedAt": _iso_date(row[7]),
        }
        for row in rows
    ]


def enable_group_classification(
    connection: Any, classification_sequence: int, establishment: int, username: str
) -> int:
    """Habilita ou reativa uma classificação do catálogo para o estabelecimento."""
    cursor = connection.cursor()
    try:
        sequence = cursor.var(int)
        cursor.callproc(
            "INTERFACE_CADASTRO_CLASSIF_GRUPO_PCK.HABILITAR",
            [classification_sequence, establishment, username, sequence],
        )
        connection.commit()
        value = scalar_out(sequence.getvalue())
        return int(value)
    except oracledb.DatabaseError as error:
        connection.rollback()
        if "ORA-20002" in str(error):
            raise ValueError(
                "Classificação ativa não encontrada para o estabelecimento informado."
            ) from error
        raise
    finally:
        cursor.close()


def disable_group_classification(
    connection: Any, classification_sequence: int, establishment: int, username: str
) -> None:
    """Inativa uma classificação habilitada, preservando o histórico."""
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_CADASTRO_CLASSIF_GRUPO_PCK.INATIVAR",
            [classification_sequence, establishment, username],
        )
        connection.commit()
    except oracledb.DatabaseError as error:
        connection.rollback()
        if "ORA-20003" in str(error):
            raise ValueError("Classificação habilitada não encontrada.") from error
        raise
    finally:
        cursor.close()


def delete_group_classification(
    connection: Any, classification_sequence: int, establishment: int
) -> int:
    """Exclui a classificação e todas as configurações de grupos vinculadas."""
    cursor = connection.cursor()
    try:
        groups_deleted = cursor.var(int)
        cursor.callproc(
            "INTERFACE_CADASTRO_CLASSIF_GRUPO_PCK.EXCLUIR",
            [classification_sequence, establishment, groups_deleted],
        )
        connection.commit()
        value = scalar_out(groups_deleted.getvalue())
        return int(value or 0)
    except oracledb.DatabaseError as error:
        connection.rollback()
        if "ORA-20004" in str(error):
            raise ValueError("Classificação configurada não encontrada.") from error
        raise
    finally:
        cursor.close()
