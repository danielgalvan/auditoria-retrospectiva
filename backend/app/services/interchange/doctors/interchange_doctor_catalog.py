"""Catálogo e configuração dos usuários da equipe do relatório de intercâmbio."""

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
                "username": str(username or "").strip(),
                "tasyStatus": str(tasy_status or "").strip(),
                "role": str(role or "").strip(),
                "active": active == "S",
                "updatedBy": str(updated_by).strip() if updated_by else None,
                "updatedAt": updated_at.isoformat() if updated_at else None,
            }
            for (
                code,
                name,
                username,
                tasy_status,
                role,
                active,
                updated_by,
                updated_at,
            ) in source.fetchall()
            if code is not None and name is not None
        ]
    finally:
        if source is not None:
            source.close()
        cursor.close()


def get_interchange_nurse_physician_links(connection: Any) -> list[dict[str, Any]]:
    cursor = connection.cursor()
    source = None
    try:
        result = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            "INTERFACE_CADASTRO_MEDICO_INTERCAMBIO_PCK.OBTER_VINCULOS", [result]
        )
        source = result.getvalue()
        return [
            {
                "nurseMemberSequence": str(nurse_sequence),
                "doctorMemberSequence": (
                    str(doctor_sequence) if doctor_sequence is not None else None
                ),
                "doctorName": str(doctor_name or "").strip() or None,
                "doctorUsername": str(doctor_username or "").strip() or None,
                "active": active == "S",
            }
            for (
                nurse_sequence,
                doctor_sequence,
                doctor_name,
                doctor_username,
                active,
            ) in source.fetchall()
            if nurse_sequence is not None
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


def save_interchange_doctor_roles(
    connection: Any, member_sequences: list[int], role: str, username: str
) -> int:
    """Aplica o mesmo papel aos usuários selecionados em uma única transação."""
    cursor = connection.cursor()
    try:
        for member_sequence in member_sequences:
            cursor.callproc(
                "INTERFACE_CADASTRO_MEDICO_INTERCAMBIO_PCK.SALVAR_PAPEL",
                [member_sequence, role, username],
            )
        connection.commit()
        return len(member_sequences)
    except oracledb.DatabaseError as error:
        connection.rollback()
        _raise_interchange_doctor_error(error)
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()


def save_interchange_nurse_physician_link(
    connection: Any,
    nurse_member_sequence: int,
    doctor_member_sequence: int | None,
    active: bool,
    username: str,
) -> None:
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_CADASTRO_MEDICO_INTERCAMBIO_PCK.SALVAR_VINCULO",
            [
                nurse_member_sequence,
                doctor_member_sequence,
                "S" if active else "N",
                username,
            ],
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
        raise LookupError("Usuário não encontrado no catálogo do Tasy.") from error
    if "ORA-20031" in message:
        raise ValueError(
            "Informe o usuário e quem está efetuando a alteração."
        ) from error
    if "ORA-20032" in message:
        raise ValueError("Situação do usuário inválida.") from error
    if "ORA-20034" in message:
        raise ValueError("Papel do usuário inválido.") from error
    if "ORA-20035" in message:
        raise ValueError("O usuário informado não é um enfermeiro da equipe.") from error
    if "ORA-20036" in message:
        raise ValueError("O usuário selecionado não é um médico da equipe.") from error
    if "ORA-20037" in message:
        raise ValueError("Selecione um médico antes de habilitar o vínculo.") from error
    raise error
