"""Catálogo e configuração de médicos disponíveis no relatório de intercâmbio."""

from typing import Any

import oracledb


def get_interchange_doctor_catalog(connection: Any) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    source = None
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_MEDICO_INTERCAMBIO_PCK.OBTER_CATALOGO", [result]
        )
        source = result.getvalue()
        return [
            {
                "code": str(code),
                "name": str(name or "").strip(),
                "tasyStatus": str(tasy_status or "").strip(),
                "active": active == "S",
                "updatedBy": str(updated_by).strip() if updated_by else None,
                "updatedAt": updated_at.isoformat() if updated_at else None,
            }
            for code, name, tasy_status, active, updated_by, updated_at in source.fetchall()
            if code is not None and name is not None
        ]
    finally:
        if source is not None:
            source.close()
        cursor.close()


def save_interchange_doctor(
    connection: Any, member_sequence: int, active: bool, username: str
) -> None:
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_CADASTRO_MEDICO_INTERCAMBIO_PCK.SALVAR_MEDICO",
            [member_sequence, "S" if active else "N", username],
        )
        connection.commit()
    except oracledb.DatabaseError as error:
        connection.rollback()
        _raise_interchange_doctor_error(error)
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def _raise_interchange_doctor_error(error: oracledb.DatabaseError) -> None:
    message = str(error)
    if "ORA-20033" in message:
        raise LookupError("Médico não encontrado no catálogo do Tasy.") from error
    if "ORA-20031" in message:
        raise ValueError("Informe o médico e o usuário.") from error
    if "ORA-20032" in message:
        raise ValueError("Situação do médico inválida.") from error
    raise error
