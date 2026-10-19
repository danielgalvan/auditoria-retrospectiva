"""Consulta ocorrências ativas e sua classificação no catálogo do Tasy."""

from typing import Any

import oracledb


def get_occurrence_catalog(connection: Any) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc("INTERFACE_CADASTRO_OCORRENCIA_PCK.OBTER_CATALOGO", [output])
        result_cursor = output.getvalue()
        return [_map_catalog_row(row) for row in result_cursor.fetchall()]
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def save_occurrence_configuration(
    connection: Any,
    occurrence_sequence: int,
    occurrence_type: str | None,
    enabled: bool,
    username: str,
) -> None:
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_CADASTRO_OCORRENCIA_PCK.SALVAR_CONFIGURACAO",
            [
                occurrence_sequence,
                occurrence_type,
                "S" if enabled else "N",
                username,
            ],
        )
        connection.commit()
    except oracledb.DatabaseError as error:
        connection.rollback()
        message = str(error)
        if "ORA-20302" in message:
            raise ValueError("Selecione um tipo válido antes de habilitar a ocorrência.") from error
        if "ORA-20303" in message:
            raise LookupError("A ocorrência ativa não foi encontrada no Tasy.") from error
        if "ORA-20301" in message:
            raise ValueError("Os dados da configuração da ocorrência são inválidos.") from error
        raise
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def _map_catalog_row(row: tuple[Any, ...]) -> dict[str, Any]:
    return {
        "sequence": int(row[0]),
        "code": str(row[1] or "").strip(),
        "description": str(row[2] or "").strip(),
        "classification": str(row[3] or "").strip(),
        "occurrenceType": str(row[4] or "").strip() or None,
        "enabled": row[5] == "S",
    }
