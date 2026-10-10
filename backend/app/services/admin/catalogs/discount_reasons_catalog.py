"""Consulta e configura motivos de glosa/liberação para uso na interface."""

from datetime import date, datetime
from typing import Any

import oracledb


def get_discount_reason_catalog(
    connection: Any, establishment: int, motive_type: str
) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_MOTIVO_AUDITORIA_PCK.OBTER_CATALOGO",
            [establishment, motive_type, output],
        )
        result_cursor = output.getvalue()
        return [_map_catalog_row(row) for row in result_cursor.fetchall()]
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()


def save_discount_reason(
    connection: Any,
    establishment: int,
    motive_type: str,
    motive_sequence: int,
    active: bool,
    requires_opinion: bool,
    username: str,
    opinion: str | None = None,
    update_opinion: bool = False,
) -> None:
    cursor = connection.cursor()
    try:
        _call_save_motive(
            cursor,
            establishment,
            motive_type,
            motive_sequence,
            active,
            requires_opinion,
            username,
            opinion,
            update_opinion,
        )
        connection.commit()
    except oracledb.DatabaseError as error:
        connection.rollback()
        _raise_catalog_error(error)
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def save_discount_reason_bulk(
    connection: Any,
    establishment: int,
    motive_type: str,
    motive_sequences: list[int],
    active: bool | None,
    requires_opinion: bool | None,
    username: str,
) -> int:
    catalog = get_discount_reason_catalog(connection, establishment, motive_type)
    catalog_by_sequence = {item["sequence"]: item for item in catalog}
    missing_sequences = [sequence for sequence in motive_sequences if sequence not in catalog_by_sequence]
    if missing_sequences:
        raise LookupError("Um ou mais motivos não estão disponíveis no catálogo do Tasy.")

    cursor = connection.cursor()
    try:
        for sequence in motive_sequences:
            current = catalog_by_sequence[sequence]
            _call_save_motive(
                cursor,
                establishment,
                motive_type,
                sequence,
                current["active"] if active is None else active,
                current["requiresOpinion"] if requires_opinion is None else requires_opinion,
                username,
                update_opinion=False,
            )
        connection.commit()
        return len(motive_sequences)
    except oracledb.DatabaseError as error:
        connection.rollback()
        _raise_catalog_error(error)
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def _call_save_motive(
    cursor: Any,
    establishment: int,
    motive_type: str,
    motive_sequence: int,
    active: bool,
    requires_opinion: bool,
    username: str,
    opinion: str | None = None,
    update_opinion: bool = False,
) -> None:
    cursor.callproc(
        "INTERFACE_CADASTRO_MOTIVO_AUDITORIA_PCK.SALVAR_MOTIVO",
        [
            motive_sequence,
            establishment,
            motive_type,
            "S" if active else "N",
            "S" if requires_opinion else "N",
            opinion,
            "S" if update_opinion else "N",
            username,
        ],
    )


def _map_catalog_row(row: tuple[Any, ...]) -> dict[str, Any]:
    return {
        "sequence": int(row[0]),
        "description": str(row[1] or "").strip(),
        "opinion": str(row[2] or "").strip(),
        "configurationSequence": int(row[3]) if row[3] is not None else None,
        "active": row[4] == "S",
        "requiresOpinion": row[5] == "S",
        "updatedBy": str(row[6] or "").strip() or None,
        "updatedAt": _iso_date(row[7]),
    }


def _iso_date(value: Any) -> str | None:
    if value is None:
        return None
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    return str(value)


def _raise_catalog_error(error: oracledb.DatabaseError) -> None:
    message = str(error)
    if "ORA-20014" in message:
        raise LookupError("Motivo ativo não encontrado no catálogo do Tasy.") from error
    if any(code in message for code in ("ORA-20010", "ORA-20011", "ORA-20012", "ORA-20013")):
        raise ValueError("Os dados da configuração do motivo são inválidos.") from error
    raise error
