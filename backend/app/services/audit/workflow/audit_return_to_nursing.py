"""Retorno da auditoria médica ao grupo de Enfermagem anterior."""

from typing import Any


def return_audit_to_nursing(
    connection: Any,
    audit_number: int,
    group_history_sequence: int,
    username: str,
    establishment: int,
) -> None:
    """Executa a regra de retorno pela fachada Oracle do fluxo de auditoria."""
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_ACOES_PCK.RETORNAR_ENFERMAGEM",
            [
                audit_number,
                group_history_sequence,
                username,
                establishment,
            ],
        )
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        cursor.close()
