"""Adaptador das especialidades vigentes consultadas pelo Oracle."""

import json
from typing import Any

import oracledb


def get_current_provider_specialties(
    connection: Any, provider_sequences: set[int]
) -> dict[int, list[dict[str, Any]]]:
    """Retorna especialidades médicas vigentes, destacando a especialidade principal."""
    provider_ids = sorted({int(sequence) for sequence in provider_sequences if sequence})
    specialties_by_provider: dict[int, list[dict[str, Any]]] = {}
    cursor = connection.cursor()
    try:
        for offset in range(0, len(provider_ids), 500):
            batch = provider_ids[offset : offset + 500]
            output = cursor.var(oracledb.CURSOR)
            cursor.callproc(
                "INTERFACE_AUDITORIA_PRESTADOR_PCK.OBTER_ESPECIALIDADES",
                [json.dumps(batch), output],
            )
            result_cursor = output.getvalue()
            try:
                for provider_sequence, code, description, primary, _priority in result_cursor.fetchall():
                    specialties_by_provider.setdefault(int(provider_sequence), []).append(
                        {
                            "code": str(code or "").strip(),
                            "description": str(description or "").strip(),
                            "isPrimary": str(primary or "").strip().upper() == "S",
                        }
                    )
            finally:
                result_cursor.close()
    finally:
        cursor.close()
    return specialties_by_provider
