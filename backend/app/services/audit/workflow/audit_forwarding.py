"""Encaminhamento de auditoria entre grupos."""

from typing import Any


def forward_audit(
    connection: Any,
    observation: str,
    destination_group: int,
    audit_number: int,
    current_group: int,
    username: str,
    establishment: int,
) -> None:
    """Executa a fachada Oracle que envia uma auditoria ao grupo selecionado."""
    cursor = connection.cursor()
    try:
        cursor.callproc(
            "INTERFACE_AUDITORIA_ACOES_PCK.ENCAMINHAR",
            [
                observation,
                destination_group,
                audit_number,
                current_group,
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
