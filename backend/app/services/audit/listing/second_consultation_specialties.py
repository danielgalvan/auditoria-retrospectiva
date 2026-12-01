"""Especialidades vigentes dos prestadores da ficha de Segunda Consulta."""

import json
from typing import Any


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
            cursor.execute(
                """
                SELECT prestador.nr_seq_prestador,
                       especialidade.cd_especialidade,
                       especialidade.ds_especialidade,
                       prestador.ie_especialidade_princ,
                       medico_especialidade.nr_seq_prioridade
                  FROM pls_prestador_med_espec prestador
                  JOIN especialidade_medica especialidade
                    ON especialidade.cd_especialidade = prestador.cd_especialidade
                   AND especialidade.ie_situacao = 'A'
                  LEFT JOIN medico_especialidade medico_especialidade
                    ON medico_especialidade.cd_pessoa_fisica = prestador.cd_pessoa_fisica
                   AND medico_especialidade.cd_especialidade = prestador.cd_especialidade
                 WHERE prestador.nr_seq_prestador IN (
                       SELECT nr FROM JSON_TABLE(:provider_ids, '$[*]' COLUMNS (nr NUMBER PATH '$'))
                 )
                   AND (prestador.dt_inicio_vigencia IS NULL
                        OR TRUNC(prestador.dt_inicio_vigencia) <= TRUNC(SYSDATE))
                   AND (prestador.dt_fim_vigencia IS NULL
                        OR TRUNC(prestador.dt_fim_vigencia) >= TRUNC(SYSDATE))
                 ORDER BY prestador.nr_seq_prestador,
                          medico_especialidade.nr_seq_prioridade NULLS LAST,
                          especialidade.ds_especialidade
                """,
                {"provider_ids": json.dumps(batch)},
            )
            for provider_sequence, code, description, primary, _priority in cursor.fetchall():
                specialties_by_provider.setdefault(int(provider_sequence), []).append(
                    {
                        "code": str(code or "").strip(),
                        "description": str(description or "").strip(),
                        "isPrimary": str(primary or "").strip().upper() == "S",
                    }
                )
    finally:
        cursor.close()
    return specialties_by_provider
