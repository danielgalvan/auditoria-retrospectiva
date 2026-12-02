"""Adaptadores Oracle para as decisões da ficha de Segunda Consulta."""

from typing import Any

import oracledb


_PACKAGE = "INTERFACE_AUD_SEG_CONS_DEC_PCK"


def get_second_consultation_decision(
    connection: Any, nr_seq_analise: int, nr_seq_guia: int
) -> dict[str, Any] | None:
    cursor = connection.cursor()
    result_cursor = None
    try:
        output = cursor.var(oracledb.CURSOR)
        cursor.callproc(
            f"{_PACKAGE}.OBTER_DECISAO",
            [nr_seq_analise, nr_seq_guia, output],
        )
        result_cursor = output.getvalue()
        row = result_cursor.fetchone()
    finally:
        if result_cursor is not None:
            result_cursor.close()
        cursor.close()

    if row is None:
        return None

    decision, complement, username, updated_at = row
    return {
        "decision": str(decision or "").strip() or None,
        "complement": str(complement or ""),
        "username": str(username or "").strip(),
        "updatedAt": updated_at.isoformat() if updated_at else None,
    }


def save_second_consultation_decision(
    connection: Any,
    nr_seq_analise: int,
    nr_seq_guia: int,
    decision: str,
    complement: str,
    username: str,
) -> dict[str, Any]:
    cursor = connection.cursor()
    try:
        cursor.callproc(
            f"{_PACKAGE}.SALVAR_DECISAO",
            [
                nr_seq_analise,
                nr_seq_guia,
                decision,
                complement,
                username,
            ],
        )
        connection.commit()
    except oracledb.DatabaseError as error:
        connection.rollback()
        message = str(error)
        if "ORA-20041" in message:
            raise ValueError("Informe análise, guia e usuário válidos.") from error
        if "ORA-20042" in message:
            raise ValueError("Decisão de Segunda Consulta inválida.") from error
        if "ORA-20043" in message:
            raise ValueError("A guia informada não pertence à análise.") from error
        raise
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()

    return get_second_consultation_decision(connection, nr_seq_analise, nr_seq_guia) or {}
